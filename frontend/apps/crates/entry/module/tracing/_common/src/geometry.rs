//! Polyline geometry in glyph units.

pub use shared::domain::module::body::tracing::path::Point;
use shared::domain::module::body::tracing::{
    path::{parse_path, polyline_to_path, PathError},
    Stroke, GLYPH_BOX,
};

use crate::config::RESAMPLE_STEP;

/// Length of a polyline.
pub fn polyline_length(points: &[Point]) -> f32 {
    points.windows(2).map(|w| w[0].distance(&w[1])).sum()
}

/// Resample a polyline so consecutive points are `step` apart along it. The first and last
/// points are always kept.
pub fn resample(points: &[Point], step: f32) -> Vec<Point> {
    let mut out = Vec::new();
    let Some(first) = points.first() else {
        return out;
    };
    out.push(*first);
    let mut carried = 0.0f32; // distance travelled since the last emitted point
    for w in points.windows(2) {
        let (a, b) = (w[0], w[1]);
        let seg = a.distance(&b);
        if seg <= 0.0 {
            continue;
        }
        let mut along = step - carried;
        while along <= seg {
            let t = along / seg;
            out.push(Point::new(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
            along += step;
        }
        carried = seg - (along - step);
    }
    if let (Some(last), Some(end)) = (out.last(), points.last()) {
        if last.distance(end) > 1e-3 {
            out.push(*end);
        }
    }
    out
}

/// A polyline with arc lengths, for projecting points onto it.
#[derive(Clone, Debug)]
pub struct Polyline {
    /// The points
    pub points: Vec<Point>,
    /// Arc length at each point
    pub cumulative: Vec<f32>,
}

impl Polyline {
    /// Build from points
    pub fn new(points: Vec<Point>) -> Self {
        let mut cumulative = Vec::with_capacity(points.len());
        let mut total = 0.0;
        for (i, p) in points.iter().enumerate() {
            if i > 0 {
                total += points[i - 1].distance(p);
            }
            cumulative.push(total);
        }
        Self { points, cumulative }
    }

    /// Total length
    pub fn length(&self) -> f32 {
        self.cumulative.last().copied().unwrap_or(0.0)
    }

    /// Start point
    pub fn start(&self) -> Point {
        self.points.first().copied().unwrap_or_default()
    }

    /// End point
    pub fn end(&self) -> Point {
        self.points.last().copied().unwrap_or_default()
    }

    /// Distance from `p` to the nearest point on the polyline, and the arc length there.
    pub fn project(&self, p: &Point) -> (f32, f32) {
        if self.points.len() == 1 {
            return (p.distance(&self.points[0]), 0.0);
        }
        let mut best = (f32::INFINITY, 0.0);
        for (i, w) in self.points.windows(2).enumerate() {
            let (a, b) = (w[0], w[1]);
            let (dx, dy) = (b.x - a.x, b.y - a.y);
            let len2 = dx * dx + dy * dy;
            let t = if len2 > 0.0 {
                (((p.x - a.x) * dx + (p.y - a.y) * dy) / len2).clamp(0.0, 1.0)
            } else {
                0.0
            };
            let q = Point::new(a.x + dx * t, a.y + dy * t);
            let d = p.distance(&q);
            if d < best.0 {
                best = (d, self.cumulative[i] + t * len2.sqrt());
            }
        }
        best
    }

    /// Like [`Self::project`], but only over the part of the polyline whose arc length is within
    /// `window` of `near_s`.
    pub fn project_within(&self, p: &Point, near_s: f32, window: f32) -> (f32, f32) {
        if self.points.len() == 1 {
            return (p.distance(&self.points[0]), 0.0);
        }
        let (lo, hi) = (near_s - window, near_s + window);
        let mut best = (f32::INFINITY, near_s);
        for (i, w) in self.points.windows(2).enumerate() {
            if self.cumulative[i + 1] < lo || self.cumulative[i] > hi {
                continue;
            }
            let (a, b) = (w[0], w[1]);
            let (dx, dy) = (b.x - a.x, b.y - a.y);
            let len2 = dx * dx + dy * dy;
            let t = if len2 > 0.0 {
                (((p.x - a.x) * dx + (p.y - a.y) * dy) / len2).clamp(0.0, 1.0)
            } else {
                0.0
            };
            let q = Point::new(a.x + dx * t, a.y + dy * t);
            let d = p.distance(&q);
            if d < best.0 {
                best = (d, self.cumulative[i] + t * len2.sqrt());
            }
        }
        best
    }

    /// Distance from `p` to the nearest point on the polyline.
    pub fn distance(&self, p: &Point) -> f32 {
        self.project(p).0
    }

    /// Unit direction at arc length `s` (for drawing arrows)
    pub fn direction_at(&self, s: f32) -> (f32, f32) {
        for (i, w) in self.points.windows(2).enumerate() {
            if self.cumulative[i + 1] >= s {
                let (dx, dy) = (w[1].x - w[0].x, w[1].y - w[0].y);
                let len = (dx * dx + dy * dy).sqrt();
                if len > 0.0 {
                    return (dx / len, dy / len);
                }
            }
        }
        (1.0, 0.0)
    }

    /// Point at arc length `s`
    pub fn point_at(&self, s: f32) -> Point {
        for (i, w) in self.points.windows(2).enumerate() {
            let (s0, s1) = (self.cumulative[i], self.cumulative[i + 1]);
            if s1 >= s {
                let t = if s1 > s0 { (s - s0) / (s1 - s0) } else { 0.0 };
                return Point::new(
                    w[0].x + (w[1].x - w[0].x) * t,
                    w[0].y + (w[1].y - w[0].y) * t,
                );
            }
        }
        self.end()
    }
}

/// An expected stroke: flattened and resampled every [`RESAMPLE_STEP`] units.
#[derive(Clone, Debug)]
pub struct ExpectedStroke {
    /// The resampled centerline
    pub line: Polyline,
}

impl ExpectedStroke {
    /// Build from stroke path data
    pub fn from_stroke(stroke: &Stroke) -> Result<Self, PathError> {
        let parsed = parse_path(&stroke.path)?;
        let flat = parsed.flatten(RESAMPLE_STEP);
        Ok(Self {
            line: Polyline::new(resample(&flat, RESAMPLE_STEP)),
        })
    }

    /// Build from many strokes, skipping any that fail to parse
    pub fn from_strokes(strokes: &[Stroke]) -> Vec<Self> {
        strokes
            .iter()
            .filter_map(|s| Self::from_stroke(s).ok())
            .collect()
    }

    /// Start point
    pub fn start(&self) -> Point {
        self.line.start()
    }

    /// Length
    pub fn length(&self) -> f32 {
        self.line.length()
    }
}

/// Ramer–Douglas–Peucker simplification.
pub fn simplify(points: &[Point], tolerance: f32) -> Vec<Point> {
    if points.len() < 3 {
        return points.to_vec();
    }
    let mut keep = vec![false; points.len()];
    keep[0] = true;
    keep[points.len() - 1] = true;
    let mut stack = vec![(0usize, points.len() - 1)];
    while let Some((start, end)) = stack.pop() {
        if end <= start + 1 {
            continue;
        }
        let (a, b) = (points[start], points[end]);
        let mut max_d = 0.0;
        let mut index = start;
        for (i, p) in points.iter().enumerate().take(end).skip(start + 1) {
            let d = segment_distance(p, &a, &b);
            if d > max_d {
                max_d = d;
                index = i;
            }
        }
        if max_d > tolerance {
            keep[index] = true;
            stack.push((start, index));
            stack.push((index, end));
        }
    }
    points
        .iter()
        .zip(keep)
        .filter_map(|(p, k)| k.then_some(*p))
        .collect()
}

fn segment_distance(p: &Point, a: &Point, b: &Point) -> f32 {
    let (dx, dy) = (b.x - a.x, b.y - a.y);
    let len2 = dx * dx + dy * dy;
    if len2 == 0.0 {
        return p.distance(a);
    }
    let t = (((p.x - a.x) * dx + (p.y - a.y) * dy) / len2).clamp(0.0, 1.0);
    p.distance(&Point::new(a.x + dx * t, a.y + dy * t))
}

/// One pass of Chaikin corner cutting, keeping the end points.
pub fn smooth(points: &[Point]) -> Vec<Point> {
    if points.len() < 3 {
        return points.to_vec();
    }
    let mut out = vec![points[0]];
    for w in points.windows(2) {
        let (a, b) = (w[0], w[1]);
        out.push(Point::new(0.75 * a.x + 0.25 * b.x, 0.75 * a.y + 0.25 * b.y));
        out.push(Point::new(0.25 * a.x + 0.75 * b.x, 0.25 * a.y + 0.75 * b.y));
    }
    out.push(points[points.len() - 1]);
    out
}

/// Clamp a point into the glyph box.
pub fn clamp_to_box(p: Point) -> Point {
    Point::new(p.x.clamp(0.0, GLYPH_BOX), p.y.clamp(0.0, GLYPH_BOX))
}

/// Turn a hand-drawn polyline into stroke path data: simplify (RDP, tolerance 3 units),
/// smooth, and write as `M…L…`. Returns `None` when fewer than 2 distinct points remain.
pub fn drawn_points_to_stroke(points: &[Point]) -> Option<Stroke> {
    let clamped: Vec<Point> = points.iter().map(|p| clamp_to_box(*p)).collect();
    let simplified = simplify(&clamped, 3.0);
    if simplified.len() < 2 || polyline_length(&simplified) <= 0.0 {
        return None;
    }
    let smoothed = smooth(&simplified);
    Some(Stroke::new(polyline_to_path(&smoothed)))
}

/// Points of a stroke path, flattened (for the editor's point editing).
pub fn stroke_points(stroke: &Stroke) -> Vec<Point> {
    match parse_path(&stroke.path) {
        Ok(parsed) => {
            let mut pts = vec![parsed.start];
            pts.extend(parsed.segments.iter().map(|s| s.end()));
            pts
        }
        Err(_) => Vec::new(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn resample_spacing() {
        let pts = resample(&[Point::new(0.0, 0.0), Point::new(10.0, 0.0)], 4.0);
        assert_eq!(pts.len(), 4); // 0, 4, 8, 10
        assert_eq!(pts[1], Point::new(4.0, 0.0));
        assert_eq!(pts[3], Point::new(10.0, 0.0));
    }

    #[test]
    fn resample_across_corners() {
        let pts = resample(
            &[
                Point::new(0.0, 0.0),
                Point::new(6.0, 0.0),
                Point::new(6.0, 6.0),
            ],
            4.0,
        );
        // 0, 4, (6,2), (6,6)
        assert_eq!(pts.len(), 4);
        assert!((pts[2].y - 2.0).abs() < 1e-4);
    }

    #[test]
    fn projection() {
        let line = Polyline::new(vec![Point::new(0.0, 0.0), Point::new(100.0, 0.0)]);
        let (d, s) = line.project(&Point::new(30.0, 10.0));
        assert!((d - 10.0).abs() < 1e-4);
        assert!((s - 30.0).abs() < 1e-4);
    }

    #[test]
    fn simplify_straight_line() {
        let pts: Vec<Point> = (0..50).map(|i| Point::new(i as f32, 0.5)).collect();
        assert_eq!(simplify(&pts, 3.0).len(), 2);
    }

    #[test]
    fn drawn_stroke() {
        let pts: Vec<Point> = (0..50)
            .map(|i| Point::new(100.0 + i as f32 * 4.0, 500.0))
            .collect();
        let stroke = drawn_points_to_stroke(&pts).unwrap();
        assert_eq!(stroke.path, "M100 500 L296 500");
        assert!(drawn_points_to_stroke(&[Point::new(1.0, 1.0)]).is_none());
    }
}
