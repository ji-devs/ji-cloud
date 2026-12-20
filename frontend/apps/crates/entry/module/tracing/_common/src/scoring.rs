//! The scoring state machine for one try at one item.
//!
//! Everything is in glyph units: convert pointer positions into the 1000 box before calling.
//! The machine also owns the "ink" (what the student drew, with colors and off-track flags),
//! so the board can render straight from it and the score card can show the trace.

use shared::domain::module::body::tracing::{OutOfOrder, Strictness, TraceItem};

use crate::{
    config::{
        tolerance, BEST_FIT_MARGIN_RATIO, COVERAGE_COMPLETE, DIRECTION_MONOTONIC, MIN_STROKE_RATIO,
        PROJECTION_WINDOW_RATIO, RESAMPLE_STEP,
    },
    geometry::{polyline_length, resample, ExpectedStroke, Point},
};

/// Index into the color palette. The board decides what each id looks like.
pub type ColorId = u8;

/// A drawn point and whether it was off track (outside lane + tolerance).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct InkPoint {
    /// Position in glyph units
    pub p: Point,
    /// Further than the tolerance from every centerline
    pub off: bool,
}

/// A run of line drawn in one color.
#[derive(Clone, Debug, PartialEq)]
pub struct InkSegment {
    /// The color
    pub color: ColorId,
    /// The points
    pub points: Vec<InkPoint>,
}

/// Settings for a try.
#[derive(Clone, Copy, Debug)]
pub struct TryConfig {
    /// Lane width in glyph units
    pub lane_width: f32,
    /// Strictness
    pub strictness: Strictness,
    /// What to do with out-of-order strokes
    pub out_of_order: OutOfOrder,
}

/// Progress on one expected stroke.
#[derive(Clone, Debug)]
pub struct StrokeProgress {
    covered: Vec<bool>,
    /// 90% covered (or tapped, for a dot)
    pub complete: bool,
    /// Right order and direction, never rejected
    pub right_first_time: bool,
    /// Shorter than the lane width
    pub is_dot: bool,
}

impl StrokeProgress {
    /// Share of samples covered, 0–1
    pub fn coverage(&self) -> f32 {
        if self.covered.is_empty() {
            return 0.0;
        }
        self.covered.iter().filter(|c| **c).count() as f32 / self.covered.len() as f32
    }
}

/// A student stroke that was kept.
#[derive(Clone, Debug)]
struct StudentStroke {
    assigned: usize,
    raw: Vec<Point>,
    ink: Vec<InkSegment>,
}

#[derive(Clone, Debug)]
struct ActiveStroke {
    raw: Vec<Point>,
    ink: Vec<InkSegment>,
    /// continuing a kept stroke on this expected stroke
    continuation_of: Option<usize>,
    /// this pointer-down completed (or was assigned to) a dot
    dot: Option<usize>,
}

/// The score of a finished try.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TryScore {
    /// Stayed inside the lines, 0–100
    pub inside: u8,
    /// Strokes in the right order, 0–100
    pub order: u8,
    /// round(inside × order / 100)
    pub score: u8,
}

/// What a pointer-down did.
#[derive(Clone, Debug, PartialEq)]
pub enum DownOutcome {
    /// A new stroke started
    Started,
    /// An incomplete stroke is being continued
    Continued(usize),
    /// A dot was completed by the tap
    DotCompleted(usize),
    /// A dot out of order was tapped and rejected; start at this stroke instead
    DotRejected {
        /// where the student should start
        start_at: usize,
    },
    /// The try is already finished
    Ignored,
}

/// What a pointer-up did.
#[derive(Clone, Debug, PartialEq)]
pub enum UpOutcome {
    /// Nothing was drawn, or it was a tap away from any dot
    Ignored,
    /// The stroke was kept on an expected stroke
    Accepted {
        /// the expected stroke
        stroke: usize,
        /// it is now complete
        complete: bool,
        /// it was out of order or the wrong direction (kept under "Let them go on")
        marked: bool,
        /// every stroke is complete: the score
        finished: Option<TryScore>,
    },
    /// The stroke was out of order or the wrong direction and was removed
    Rejected {
        /// where the student should start
        start_at: usize,
        /// the ink that was removed (to fade out)
        ink: Vec<InkSegment>,
    },
}

/// One try at one item.
#[derive(Clone, Debug)]
pub struct TryState {
    config: TryConfig,
    expected: Vec<ExpectedStroke>,
    progress: Vec<StrokeProgress>,
    kept: Vec<StudentStroke>,
    active: Option<ActiveStroke>,
    finished: Option<TryScore>,
}

impl TryState {
    /// Start a try for an item.
    pub fn new(item: &TraceItem, strictness: Strictness, out_of_order: OutOfOrder) -> Self {
        let expected = ExpectedStroke::from_strokes(&item.strokes);
        Self::from_expected(
            expected,
            TryConfig {
                lane_width: item.lane_width,
                strictness,
                out_of_order,
            },
        )
    }

    /// Start a try from expected strokes.
    pub fn from_expected(expected: Vec<ExpectedStroke>, config: TryConfig) -> Self {
        let progress = expected
            .iter()
            .map(|e| StrokeProgress {
                covered: vec![false; e.line.points.len()],
                complete: false,
                right_first_time: true,
                is_dot: e.length() < config.lane_width,
            })
            .collect();
        Self {
            config,
            expected,
            progress,
            kept: Vec::new(),
            active: None,
            finished: None,
        }
    }

    /// Clear the drawing and start the try over.
    pub fn reset(&mut self) {
        *self = Self::from_expected(std::mem::take(&mut self.expected), self.config);
    }

    /// h = lane width / 2
    pub fn half_lane(&self) -> f32 {
        self.config.lane_width / 2.0
    }

    /// t = h + k × lane width
    pub fn tolerance(&self) -> f32 {
        tolerance(self.config.lane_width, self.config.strictness)
    }

    /// The expected strokes
    pub fn expected(&self) -> &[ExpectedStroke] {
        &self.expected
    }

    /// Progress on each expected stroke
    pub fn progress(&self) -> &[StrokeProgress] {
        &self.progress
    }

    /// The first incomplete stroke
    pub fn current_stroke(&self) -> Option<usize> {
        self.progress.iter().position(|p| !p.complete)
    }

    /// Number of complete strokes
    pub fn completed_count(&self) -> usize {
        self.progress.iter().filter(|p| p.complete).count()
    }

    /// The score, once every stroke is complete
    pub fn finished(&self) -> Option<TryScore> {
        self.finished
    }

    /// Whether the student has drawn anything that is kept
    pub fn has_ink(&self) -> bool {
        !self.kept.is_empty() || self.active.is_some()
    }

    /// Every ink segment, kept strokes first, then the stroke being drawn
    pub fn ink(&self) -> Vec<&InkSegment> {
        self.kept
            .iter()
            .flat_map(|s| s.ink.iter())
            .chain(self.active.iter().flat_map(|a| a.ink.iter()))
            .collect()
    }

    /// Whether a point is off track: further than the tolerance from every centerline.
    pub fn is_off_track(&self, p: &Point) -> bool {
        let t = self.tolerance();
        self.expected.iter().all(|e| e.line.distance(p) > t)
    }

    fn ink_point(&self, p: Point) -> InkPoint {
        InkPoint {
            p,
            off: self.is_off_track(&p),
        }
    }

    /// Pointer down at `p`, drawing in `color`.
    pub fn pointer_down(&mut self, p: Point, color: ColorId) -> DownOutcome {
        if self.finished.is_some() {
            return DownOutcome::Ignored;
        }
        let Some(k) = self.current_stroke() else {
            return DownOutcome::Ignored;
        };
        let h = self.half_lane();
        let first_ink = vec![InkSegment {
            color,
            points: vec![self.ink_point(p)],
        }];

        // Dots complete on a tap. The current stroke's start wins over an out-of-order dot:
        // another dot only takes the tap when it is not near where stroke k starts.
        let near_dot =
            |i: usize| self.progress[i].is_dot && self.expected[i].line.distance(&p) <= h;
        let near_k_start = self.expected[k].start().distance(&p) <= self.config.lane_width;
        let dot_target = if near_dot(k) {
            Some(k)
        } else if self.progress[k].is_dot || !near_k_start {
            (0..self.expected.len()).find(|&j| !self.progress[j].complete && near_dot(j))
        } else {
            None
        };
        if let Some(j) = dot_target {
            if j != k {
                match self.config.out_of_order {
                    OutOfOrder::StopAndShowStart => {
                        self.progress[k].right_first_time = false;
                        return DownOutcome::DotRejected { start_at: k };
                    }
                    OutOfOrder::ContinueLosePoints => {
                        self.progress[k].right_first_time = false;
                        self.progress[j].right_first_time = false;
                    }
                }
            }
            self.progress[j].complete = true;
            self.active = Some(ActiveStroke {
                raw: vec![p],
                ink: first_ink,
                continuation_of: None,
                dot: Some(j),
            });
            return DownOutcome::DotCompleted(j);
        }

        // Continue an incomplete stroke from where it stopped
        if let Some(last) = self.kept.last() {
            let j = last.assigned;
            let stopped = last.raw.last().copied().unwrap_or_default();
            if !self.progress[j].complete
                && !self.progress[j].is_dot
                && stopped.distance(&p) <= self.config.lane_width
            {
                let mut stroke = self.kept.pop().unwrap();
                stroke.raw.push(p);
                stroke.ink.extend(first_ink);
                self.active = Some(ActiveStroke {
                    raw: stroke.raw,
                    ink: stroke.ink,
                    continuation_of: Some(j),
                    dot: None,
                });
                self.recompute_coverage(j);
                return DownOutcome::Continued(j);
            }
        }

        self.active = Some(ActiveStroke {
            raw: vec![p],
            ink: first_ink,
            continuation_of: None,
            dot: None,
        });
        DownOutcome::Started
    }

    /// Pointer moved to `p` while down. Returns whether the point is off track.
    pub fn pointer_move(&mut self, p: Point) -> bool {
        let point = self.ink_point(p);
        if let Some(active) = self.active.as_mut() {
            active.raw.push(p);
            if let Some(segment) = active.ink.last_mut() {
                segment.points.push(point);
            }
        }
        point.off
    }

    /// Change color. The stroke being drawn carries on in the new color.
    pub fn set_color(&mut self, color: ColorId) {
        if let Some(active) = self.active.as_mut() {
            let last = active.ink.last().and_then(|s| s.points.last()).copied();
            if active.ink.last().map(|s| s.color) != Some(color) {
                active.ink.push(InkSegment {
                    color,
                    points: last.into_iter().collect(),
                });
            }
        }
    }

    /// Pointer up: evaluate the stroke.
    pub fn pointer_up(&mut self) -> UpOutcome {
        let Some(active) = self.active.take() else {
            return UpOutcome::Ignored;
        };
        let Some(k) = self.current_stroke().or(active.dot) else {
            return UpOutcome::Ignored;
        };

        if let Some(j) = active.dot {
            self.kept.push(StudentStroke {
                assigned: j,
                raw: active.raw,
                ink: active.ink,
            });
            let marked = !self.progress[j].right_first_time;
            return self.accepted(j, marked);
        }

        let samples = resample(&active.raw, RESAMPLE_STEP);
        let lane = self.config.lane_width;

        let (assigned, mut out_of_order, wrong_start) = match active.continuation_of {
            Some(j) => (j, false, false),
            None => {
                if polyline_length(&active.raw) < lane * MIN_STROKE_RATIO {
                    return UpOutcome::Ignored;
                }
                self.assign(&samples, k)
            }
        };

        let right_direction =
            self.progress[assigned].is_dot || self.direction_is_right(assigned, &samples);
        if active.continuation_of.is_some() && !right_direction {
            out_of_order = true;
        }

        if out_of_order || wrong_start || !right_direction {
            match self.config.out_of_order {
                OutOfOrder::StopAndShowStart => {
                    self.progress[k].right_first_time = false;
                    if let Some(j) = active.continuation_of {
                        self.progress[j].right_first_time = false;
                        self.recompute_coverage(j);
                    }
                    return UpOutcome::Rejected {
                        start_at: k,
                        ink: active.ink,
                    };
                }
                OutOfOrder::ContinueLosePoints => {
                    if out_of_order && !wrong_start {
                        // the skipped stroke was not drawn in its place either
                        self.progress[k].right_first_time = false;
                    }
                    self.progress[assigned].right_first_time = false;
                }
            }
        }

        self.kept.push(StudentStroke {
            assigned,
            raw: active.raw,
            ink: active.ink,
        });
        self.recompute_coverage(assigned);
        let marked = out_of_order || wrong_start || !right_direction;
        self.accepted(assigned, marked)
    }

    fn accepted(&mut self, stroke: usize, marked: bool) -> UpOutcome {
        let complete = self.progress[stroke].complete;
        if self.progress.iter().all(|p| p.complete) && self.finished.is_none() {
            self.finished = Some(self.score());
        }
        UpOutcome::Accepted {
            stroke,
            complete,
            marked,
            finished: self.finished,
        }
    }

    /// Start check: returns (assigned stroke, out of order, wrong start).
    fn assign(&self, samples: &[Point], k: usize) -> (usize, bool, bool) {
        let lane = self.config.lane_width;
        let start = samples[0];
        let candidates: Vec<usize> = (0..self.expected.len())
            .filter(|&j| {
                !self.progress[j].complete
                    && !self.progress[j].is_dot
                    && self.expected[j].start().distance(&start) <= lane
            })
            .collect();
        if candidates.is_empty() {
            return (k, false, true);
        }
        let fit = |j: usize| {
            samples
                .iter()
                .map(|p| self.expected[j].line.distance(p))
                .sum::<f32>()
                / samples.len() as f32
        };
        let (best, best_fit) = candidates.iter().map(|&j| (j, fit(j))).fold(
            (candidates[0], f32::INFINITY),
            |acc, (j, f)| {
                if f < acc.1 {
                    (j, f)
                } else {
                    acc
                }
            },
        );
        let assigned =
            if candidates.contains(&k) && fit(k) <= best_fit + lane * BEST_FIT_MARGIN_RATIO {
                k
            } else {
                best
            };
        (assigned, assigned != k, false)
    }

    /// Direction check: s(last) − s(first) > 0 and at least 70% of steps don't decrease s.
    fn direction_is_right(&self, stroke: usize, samples: &[Point]) -> bool {
        let line = &self.expected[stroke].line;
        let length = line.length();
        // A closed stroke (circle, square…) can be started just behind its seam, so its arc
        // length wraps: measure direction on unwrapped arc length.
        let closed = line.start().distance(&line.end()) <= self.half_lane();
        let window = self.config.lane_width * PROJECTION_WINDOW_RATIO;
        let slack = self.half_lane() / 2.0;
        let mut s_values: Vec<f32> = Vec::with_capacity(samples.len());
        for p in samples {
            let (d_global, s_global) = line.project(p);
            let s = match s_values.last() {
                None => s_global,
                Some(&prev) => {
                    let mut local = line.project_within(p, prev, window);
                    if closed {
                        for shifted in [prev - length, prev + length] {
                            let candidate = line.project_within(p, shifted, window);
                            if candidate.0 < local.0 {
                                local = candidate;
                            }
                        }
                    }
                    if local.0 <= d_global + slack {
                        local.1
                    } else {
                        s_global
                    }
                }
            };
            s_values.push(s);
        }
        if s_values.len() < 2 {
            return false;
        }
        let deltas: Vec<f32> = s_values
            .windows(2)
            .map(|w| {
                let delta = w[1] - w[0];
                if closed && delta < -length / 2.0 {
                    delta + length
                } else if closed && delta > length / 2.0 {
                    delta - length
                } else {
                    delta
                }
            })
            .collect();
        let net: f32 = deltas.iter().sum();
        let forward = deltas.iter().filter(|d| **d >= -0.01).count();
        net > 0.0 && forward as f32 >= DIRECTION_MONOTONIC * deltas.len() as f32
    }

    fn recompute_coverage(&mut self, stroke: usize) {
        if self.progress[stroke].is_dot {
            return;
        }
        let h = self.half_lane();
        let samples: Vec<Point> = self
            .kept
            .iter()
            .filter(|s| s.assigned == stroke)
            .flat_map(|s| resample(&s.raw, RESAMPLE_STEP))
            .collect();
        let expected = &self.expected[stroke];
        let covered: Vec<bool> = expected
            .line
            .points
            .iter()
            .map(|e| samples.iter().any(|p| p.distance(e) <= h))
            .collect();
        let progress = &mut self.progress[stroke];
        progress.covered = covered;
        if progress.coverage() >= COVERAGE_COMPLETE {
            progress.complete = true;
        }
    }

    fn score(&self) -> TryScore {
        let t = self.tolerance();
        let samples: Vec<Point> = self
            .kept
            .iter()
            .flat_map(|s| resample(&s.raw, RESAMPLE_STEP))
            .collect();
        let inside_count = samples
            .iter()
            .filter(|p| self.expected.iter().any(|e| e.line.distance(p) <= t))
            .count();
        let inside = if samples.is_empty() {
            0.0
        } else {
            inside_count as f32 * 100.0 / samples.len() as f32
        };
        let right = self.progress.iter().filter(|p| p.right_first_time).count();
        let order = if self.progress.is_empty() {
            0.0
        } else {
            right as f32 * 100.0 / self.progress.len() as f32
        };
        TryScore {
            inside: inside.round() as u8,
            order: order.round() as u8,
            score: (inside * order / 100.0).round() as u8,
        }
    }
}

#[cfg(test)]
mod tests;
