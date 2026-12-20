use super::*;
use shared::domain::module::body::tracing::{path::parse_path, Stroke};
use uuid::Uuid;

const LANE: f32 = 160.0;

fn item(strokes: &[&str]) -> TraceItem {
    TraceItem::new(
        Uuid::from_u128(1),
        "test",
        strokes.iter().map(|s| Stroke::new(*s)).collect(),
        LANE,
    )
}

fn letter_a() -> TraceItem {
    item(&[
        "M500 180 L290 780",
        "M500 180 L710 780",
        "M360 580 L640 580",
    ])
}

fn try_for(item: &TraceItem, strictness: Strictness, out_of_order: OutOfOrder) -> TryState {
    TryState::new(item, strictness, out_of_order)
}

/// The points of a stroke path, finely flattened, as a student would draw them.
fn path_points(path: &str) -> Vec<Point> {
    crate::geometry::resample(&parse_path(path).unwrap().flatten(2.0), 2.0)
}

/// Draw a polyline: pointer down at the first point, move through the rest, pointer up.
fn draw(state: &mut TryState, points: &[Point]) -> UpOutcome {
    state.pointer_down(points[0], 0);
    for p in &points[1..] {
        state.pointer_move(*p);
    }
    state.pointer_up()
}

fn finished(outcome: &UpOutcome) -> Option<TryScore> {
    match outcome {
        UpOutcome::Accepted { finished, .. } => *finished,
        _ => None,
    }
}

fn shifted(points: &[Point], dx: f32) -> Vec<Point> {
    points.iter().map(|p| Point::new(p.x + dx, p.y)).collect()
}

#[test]
fn test_1_replaying_a_scores_100() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Medium, OutOfOrder::StopAndShowStart);
    let mut last = UpOutcome::Ignored;
    for stroke in &a.strokes {
        last = draw(&mut state, &path_points(&stroke.path));
    }
    assert_eq!(
        finished(&last),
        Some(TryScore {
            inside: 100,
            order: 100,
            score: 100
        })
    );
}

#[test]
fn test_2_order_2_1_3_with_continue() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Medium, OutOfOrder::ContinueLosePoints);
    let mut last = UpOutcome::Ignored;
    for index in [1, 0, 2] {
        last = draw(&mut state, &path_points(&a.strokes[index].path));
    }
    let score = finished(&last).expect("all strokes complete");
    assert!(score.order <= 33, "order {}", score.order);
    assert_eq!(score.inside, 100);
}

#[test]
fn test_2b_order_2_first_with_stop_is_rejected() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Medium, OutOfOrder::StopAndShowStart);
    let outcome = draw(&mut state, &path_points(&a.strokes[1].path));
    assert!(matches!(outcome, UpOutcome::Rejected { start_at: 0, .. }));
    assert!(!state.has_ink());
}

#[test]
fn test_3_stroke_1_backwards() {
    let a = letter_a();
    for mode in [OutOfOrder::ContinueLosePoints, OutOfOrder::StopAndShowStart] {
        let mut state = try_for(&a, Strictness::Medium, mode);
        let mut backwards = path_points(&a.strokes[0].path);
        backwards.reverse();
        let first = draw(&mut state, &backwards);
        if mode == OutOfOrder::StopAndShowStart {
            assert!(matches!(first, UpOutcome::Rejected { start_at: 0, .. }));
            draw(&mut state, &path_points(&a.strokes[0].path));
        }
        draw(&mut state, &path_points(&a.strokes[1].path));
        let last = draw(&mut state, &path_points(&a.strokes[2].path));
        let score = finished(&last).expect("all strokes complete");
        assert!(score.order <= 67, "{mode:?}: order {}", score.order);
    }
}

/// Spec test 4, as decided with the technical lead.
///
/// The spec asks for a trace shifted 0.4 × lane width sideways to pass on Gentle and Medium
/// and fail on Strict. By the scoring formula that cannot happen: h = lane / 2 = 80 and Strict's
/// tolerance t = h + 0 × lane = 80, so a 64-unit shift is inside on every strictness (Strict
/// scores 100 too), and any shift past h never completes because coverage uses h. The formula
/// is kept; the shift case asserts Gentle and Medium, and Strict is tested with a wobble that
/// completes but spends about half its length outside the lane.
#[test]
fn test_4_shifted_and_wobbly_traces() {
    let a = letter_a();
    for strictness in [Strictness::Gentle, Strictness::Medium, Strictness::Strict] {
        let mut state = try_for(&a, strictness, OutOfOrder::StopAndShowStart);
        let mut last = UpOutcome::Ignored;
        for stroke in &a.strokes {
            last = draw(&mut state, &shifted(&path_points(&stroke.path), 0.4 * LANE));
        }
        let score = finished(&last).expect("shifted trace completes");
        assert!(
            score.inside >= 95,
            "{strictness:?}: inside {}",
            score.inside
        );
    }

    // A trapezoid wave around a vertical stroke: dwells at ±100 units, crossing the centerline
    // every 120 units so every expected sample has a student point within h.
    let line = item(&["M500 140 L500 860"]);
    let wave: Vec<Point> = (0..=1440)
        .map(|i| {
            let y = 140.0 + i as f32 * 0.5;
            let u = (y - 140.0) % 240.0;
            let offset = if u < 5.0 {
                u * 20.0
            } else if u < 115.0 {
                100.0
            } else if u < 125.0 {
                100.0 - (u - 115.0) * 20.0
            } else if u < 235.0 {
                -100.0
            } else {
                -100.0 + (u - 235.0) * 20.0
            };
            Point::new(500.0 + offset, y)
        })
        .collect();
    let score_for = |strictness| {
        let mut state = try_for(&line, strictness, OutOfOrder::StopAndShowStart);
        finished(&draw(&mut state, &wave)).expect("wave completes")
    };
    assert_eq!(score_for(Strictness::Gentle).inside, 100);
    assert_eq!(score_for(Strictness::Medium).inside, 100);
    let strict = score_for(Strictness::Strict);
    assert!(strict.inside < 60, "strict inside {}", strict.inside);
    assert!(strict.score < 70);
}

#[test]
fn test_5_single_tap_never_scores() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Gentle, OutOfOrder::ContinueLosePoints);
    assert_eq!(
        state.pointer_down(Point::new(500.0, 400.0), 0),
        DownOutcome::Started
    );
    assert_eq!(state.pointer_up(), UpOutcome::Ignored);
    // even on a stroke start
    state.pointer_down(Point::new(500.0, 180.0), 0);
    assert_eq!(state.pointer_up(), UpOutcome::Ignored);
    assert_eq!(state.finished(), None);
    assert_eq!(state.completed_count(), 0);
}

#[test]
fn test_6_dot_of_i_completes_on_tap() {
    let i = item(&["M500 420 L500 780", "M500 250 L500 262"]);
    let mut state = try_for(&i, Strictness::Medium, OutOfOrder::StopAndShowStart);
    assert!(state.progress()[1].is_dot);
    draw(&mut state, &path_points(&i.strokes[0].path));
    assert_eq!(
        state.pointer_down(Point::new(505.0, 258.0), 0),
        DownOutcome::DotCompleted(1)
    );
    let score = finished(&state.pointer_up()).expect("dot finishes the letter");
    assert_eq!(score.score, 100);
}

#[test]
fn test_7_color_change_mid_stroke_is_one_stroke() {
    let l = item(&["M500 180 L500 780"]);
    let mut state = try_for(&l, Strictness::Medium, OutOfOrder::StopAndShowStart);
    let points = path_points(&l.strokes[0].path);
    let half = points.len() / 2;
    state.pointer_down(points[0], 0);
    for p in &points[1..half] {
        state.pointer_move(*p);
    }
    state.set_color(3);
    for p in &points[half..] {
        state.pointer_move(*p);
    }
    let outcome = state.pointer_up();
    assert_eq!(state.ink().len(), 2);
    assert_eq!(state.ink()[1].color, 3);
    // the second segment starts where the first ended
    assert_eq!(
        state.ink()[0].points.last().unwrap().p,
        state.ink()[1].points[0].p
    );
    assert_eq!(
        finished(&outcome),
        Some(TryScore {
            inside: 100,
            order: 100,
            score: 100
        })
    );
}

#[test]
fn short_partial_stroke_at_shared_start_stays_on_stroke_1() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Medium, OutOfOrder::StopAndShowStart);
    // the first 120 units of stroke 1, a little noisy
    let partial: Vec<Point> = path_points(&a.strokes[0].path)
        .into_iter()
        .take(60)
        .enumerate()
        .map(|(i, p)| Point::new(p.x + 6.0 * (i as f32 * 0.3).sin(), p.y))
        .collect();
    let outcome = draw(&mut state, &partial);
    assert!(
        matches!(
            outcome,
            UpOutcome::Accepted {
                stroke: 0,
                complete: false,
                marked: false,
                ..
            }
        ),
        "{outcome:?}"
    );
}

#[test]
fn incomplete_stroke_can_be_continued() {
    let l = item(&["M500 180 L500 780"]);
    let mut state = try_for(&l, Strictness::Medium, OutOfOrder::StopAndShowStart);
    let points = path_points(&l.strokes[0].path);
    let half = points.len() / 2;
    let first = draw(&mut state, &points[..half]);
    assert!(matches!(
        first,
        UpOutcome::Accepted {
            complete: false,
            ..
        }
    ));
    assert_eq!(
        state.pointer_down(points[half], 0),
        DownOutcome::Continued(0)
    );
    for p in &points[half + 1..] {
        state.pointer_move(*p);
    }
    let score = finished(&state.pointer_up()).expect("continued stroke completes");
    assert_eq!(score.order, 100);
}

#[test]
fn circle_direction() {
    // counterclockwise from the top (y down): top -> left -> bottom -> right -> top
    let circle = "M500 200 C334 200 200 334 200 500 C200 666 334 800 500 800 C666 800 800 666 800 500 C800 334 666 200 500 200";
    let shape = item(&[circle]);
    let mut state = try_for(&shape, Strictness::Medium, OutOfOrder::ContinueLosePoints);
    let score = finished(&draw(&mut state, &path_points(circle))).unwrap();
    assert_eq!(score.order, 100);

    let mut state = try_for(&shape, Strictness::Medium, OutOfOrder::ContinueLosePoints);
    let mut reversed = path_points(circle);
    reversed.reverse();
    let score = finished(&draw(&mut state, &reversed)).unwrap();
    assert_eq!(score.order, 0);
}

#[test]
fn off_track_flags() {
    let l = item(&["M500 180 L500 780"]);
    let mut state = try_for(&l, Strictness::Strict, OutOfOrder::StopAndShowStart);
    state.pointer_down(Point::new(500.0, 200.0), 0);
    assert!(!state.pointer_move(Point::new(570.0, 300.0)));
    assert!(state.pointer_move(Point::new(600.0, 300.0)));
    assert!(state.ink()[0].points[2].off);
}

#[test]
fn reset_clears_everything() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Medium, OutOfOrder::StopAndShowStart);
    draw(&mut state, &path_points(&a.strokes[0].path));
    assert_eq!(state.completed_count(), 1);
    state.reset();
    assert_eq!(state.completed_count(), 0);
    assert!(!state.has_ink());
    assert!(state.progress().iter().all(|p| p.right_first_time));
}

#[test]
fn ambiguous_start_prefers_expected_stroke_within_margin() {
    let a = letter_a();
    let mut state = try_for(&a, Strictness::Medium, OutOfOrder::StopAndShowStart);
    // 100 units straight down from the apex, leaning 5° toward stroke 2: it fits stroke 2 a
    // little better, but not by the margin, so it stays on stroke 1
    let lean = 5.0f32.to_radians();
    let down: Vec<Point> = (0..50)
        .map(|i| {
            let d = i as f32 * 2.0;
            Point::new(500.0 + d * lean.sin(), 180.0 + d * lean.cos())
        })
        .collect();
    let outcome = draw(&mut state, &down);
    assert!(
        matches!(
            outcome,
            UpOutcome::Accepted {
                stroke: 0,
                marked: false,
                ..
            }
        ),
        "{outcome:?}"
    );
}

const CIRCLE: &str = "M500 200 C334 200 200 334 200 500 C200 666 334 800 500 800 C666 800 800 666 800 500 C800 334 666 200 500 200";

/// A correctly drawn circle that starts `back` units before the seam (on the path's tail),
/// passes through the start, and stops `short` units before the end.
fn circle_across_seam(back: f32, short: f32) -> Vec<Point> {
    let line = crate::geometry::Polyline::new(path_points(CIRCLE));
    let length = line.length();
    let mut points: Vec<Point> = Vec::new();
    let mut s = length - back;
    while s < length {
        points.push(line.point_at(s));
        s += 2.0;
    }
    let mut s = 0.0;
    while s <= length - short {
        points.push(line.point_at(s));
        s += 2.0;
    }
    points
}

#[test]
fn closed_shape_started_behind_the_seam() {
    let shape = item(&[CIRCLE]);
    for (back, short) in [(10.0, 20.0), (20.0, 60.0), (40.0, 80.0)] {
        for mode in [OutOfOrder::StopAndShowStart, OutOfOrder::ContinueLosePoints] {
            let mut state = try_for(&shape, Strictness::Medium, mode);
            let outcome = draw(&mut state, &circle_across_seam(back, short));
            let score = finished(&outcome)
                .unwrap_or_else(|| panic!("{back}/{short} {mode:?}: {outcome:?}"));
            assert_eq!(score.order, 100, "{back}/{short} {mode:?}");

            let mut state = try_for(&shape, Strictness::Medium, mode);
            let mut reversed = circle_across_seam(back, short);
            reversed.reverse();
            let outcome = draw(&mut state, &reversed);
            match mode {
                OutOfOrder::StopAndShowStart => assert!(
                    matches!(outcome, UpOutcome::Rejected { start_at: 0, .. }),
                    "{back}/{short} reversed: {outcome:?}"
                ),
                OutOfOrder::ContinueLosePoints => assert_eq!(
                    finished(&outcome).map(|s| s.order),
                    Some(0),
                    "{back}/{short} reversed"
                ),
            }
        }
    }
}

#[test]
fn dot_near_current_start_does_not_steal_the_tap() {
    let shape = item(&["M500 300 L500 780", "M540 260 L540 270"]);
    for mode in [OutOfOrder::StopAndShowStart, OutOfOrder::ContinueLosePoints] {
        let mut state = try_for(&shape, Strictness::Medium, mode);
        assert_eq!(
            state.pointer_down(Point::new(500.0, 300.0), 0),
            DownOutcome::Started,
            "{mode:?}"
        );
        assert!(state.progress().iter().all(|p| p.right_first_time));
        assert!(!state.progress()[1].complete);
    }
}
