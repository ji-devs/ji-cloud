//! Parsing and flattening of the SVG path data used by tracing strokes.
//!
//! Stroke paths are a single subpath made of absolute `M`, `L`, `C` and `Q` commands, in the
//! 1000×1000 glyph box with y pointing down. Commands may repeat implicitly (`L 1 2 3 4`), and
//! numbers may be separated by spaces or commas.

use std::fmt;

/// A point in glyph units.
#[derive(Clone, Copy, Debug, PartialEq, Default)]
pub struct Point {
    /// x
    pub x: f32,
    /// y
    pub y: f32,
}

impl Point {
    /// Create a point
    pub const fn new(x: f32, y: f32) -> Self {
        Self { x, y }
    }

    /// Distance to another point
    pub fn distance(&self, other: &Point) -> f32 {
        ((self.x - other.x).powi(2) + (self.y - other.y).powi(2)).sqrt()
    }

    fn lerp(&self, other: &Point, t: f32) -> Point {
        Point::new(
            self.x + (other.x - self.x) * t,
            self.y + (other.y - self.y) * t,
        )
    }
}

/// One drawing command of a parsed path. The start point is the end of the previous segment.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Segment {
    /// Straight line to a point
    Line(Point),
    /// Quadratic curve: control, end
    Quad(Point, Point),
    /// Cubic curve: control 1, control 2, end
    Cubic(Point, Point, Point),
}

impl Segment {
    /// The end point of this segment
    pub fn end(&self) -> Point {
        match self {
            Self::Line(p) | Self::Quad(_, p) | Self::Cubic(_, _, p) => *p,
        }
    }
}

/// A parsed stroke path: a start point and the segments that follow it.
#[derive(Clone, Debug, PartialEq)]
pub struct ParsedPath {
    /// The `M` point
    pub start: Point,
    /// The segments, in order
    pub segments: Vec<Segment>,
}

/// Why a path could not be parsed.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum PathError {
    /// The path is empty
    Empty,
    /// The path does not start with `M`
    MissingMove,
    /// A command other than M, L, C or Q was found
    UnsupportedCommand(char),
    /// A second `M` was found (only one subpath is allowed)
    MultipleSubpaths,
    /// A number could not be read
    BadNumber,
    /// A command did not get the right count of numbers
    MissingNumbers,
}

impl fmt::Display for PathError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::Empty => write!(f, "path is empty"),
            Self::MissingMove => write!(f, "path must start with M"),
            Self::UnsupportedCommand(c) => write!(f, "unsupported path command {c}"),
            Self::MultipleSubpaths => write!(f, "only one subpath is allowed"),
            Self::BadNumber => write!(f, "could not read a number"),
            Self::MissingNumbers => write!(f, "a command is missing numbers"),
        }
    }
}

impl std::error::Error for PathError {}

enum Token {
    Command(char),
    Number(f32),
}

fn tokenize(path: &str) -> Result<Vec<Token>, PathError> {
    let mut tokens = Vec::new();
    let chars: Vec<char> = path.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        let c = chars[i];
        if c.is_whitespace() || c == ',' {
            i += 1;
        } else if c.is_ascii_alphabetic() && c != 'e' && c != 'E' {
            tokens.push(Token::Command(c));
            i += 1;
        } else if c.is_ascii_digit() || c == '-' || c == '+' || c == '.' {
            let start = i;
            i += 1;
            let mut seen_dot = c == '.';
            let mut seen_exp = false;
            while i < chars.len() {
                let d = chars[i];
                if d.is_ascii_digit() {
                    i += 1;
                } else if d == '.' && !seen_dot && !seen_exp {
                    seen_dot = true;
                    i += 1;
                } else if (d == 'e' || d == 'E') && !seen_exp {
                    seen_exp = true;
                    i += 1;
                    if i < chars.len() && (chars[i] == '-' || chars[i] == '+') {
                        i += 1;
                    }
                } else {
                    break;
                }
            }
            let text: String = chars[start..i].iter().collect();
            let value: f32 = text.parse().map_err(|_| PathError::BadNumber)?;
            if !value.is_finite() {
                return Err(PathError::BadNumber);
            }
            tokens.push(Token::Number(value));
        } else {
            return Err(PathError::UnsupportedCommand(c));
        }
    }
    Ok(tokens)
}

/// Parse stroke path data (single subpath, absolute `M`/`L`/`C`/`Q`).
pub fn parse_path(path: &str) -> Result<ParsedPath, PathError> {
    let tokens = tokenize(path)?;
    if tokens.is_empty() {
        return Err(PathError::Empty);
    }

    let mut iter = tokens.into_iter().peekable();
    let numbers = |iter: &mut std::iter::Peekable<std::vec::IntoIter<Token>>,
                   count: usize|
     -> Result<Vec<f32>, PathError> {
        let mut out = Vec::with_capacity(count);
        for _ in 0..count {
            match iter.next() {
                Some(Token::Number(n)) => out.push(n),
                _ => return Err(PathError::MissingNumbers),
            }
        }
        Ok(out)
    };

    let start = match iter.next() {
        Some(Token::Command('M')) => {
            let n = numbers(&mut iter, 2)?;
            Point::new(n[0], n[1])
        }
        Some(Token::Command(c)) if c != 'M' && !"LCQ".contains(c) => {
            return Err(PathError::UnsupportedCommand(c))
        }
        _ => return Err(PathError::MissingMove),
    };

    let mut segments = Vec::new();
    // Numbers right after M are implicit L commands (SVG rule)
    let mut current = 'L';
    loop {
        match iter.peek() {
            None => break,
            Some(Token::Command(c)) => {
                let c = *c;
                iter.next();
                match c {
                    'L' | 'C' | 'Q' => current = c,
                    'M' => return Err(PathError::MultipleSubpaths),
                    other => return Err(PathError::UnsupportedCommand(other)),
                }
                // a command must be followed by at least one set of numbers
                if !matches!(iter.peek(), Some(Token::Number(_))) {
                    return Err(PathError::MissingNumbers);
                }
            }
            Some(Token::Number(_)) => {
                let segment = match current {
                    'L' => {
                        let n = numbers(&mut iter, 2)?;
                        Segment::Line(Point::new(n[0], n[1]))
                    }
                    'Q' => {
                        let n = numbers(&mut iter, 4)?;
                        Segment::Quad(Point::new(n[0], n[1]), Point::new(n[2], n[3]))
                    }
                    _ => {
                        let n = numbers(&mut iter, 6)?;
                        Segment::Cubic(
                            Point::new(n[0], n[1]),
                            Point::new(n[2], n[3]),
                            Point::new(n[4], n[5]),
                        )
                    }
                };
                segments.push(segment);
            }
        }
    }

    Ok(ParsedPath { start, segments })
}

impl ParsedPath {
    /// Flatten into a polyline. Curves are split so that no piece is longer than
    /// `max_step` units (measured on the control polygon, which bounds the curve length).
    pub fn flatten(&self, max_step: f32) -> Vec<Point> {
        let max_step = max_step.max(0.5);
        let mut out = vec![self.start];
        let mut from = self.start;
        for segment in &self.segments {
            match *segment {
                Segment::Line(to) => {
                    out.push(to);
                    from = to;
                }
                Segment::Quad(c, to) => {
                    let len = from.distance(&c) + c.distance(&to);
                    let n = ((len / max_step).ceil() as usize).clamp(1, 1000);
                    for i in 1..=n {
                        let t = i as f32 / n as f32;
                        let a = from.lerp(&c, t);
                        let b = c.lerp(&to, t);
                        out.push(a.lerp(&b, t));
                    }
                    from = to;
                }
                Segment::Cubic(c1, c2, to) => {
                    let len = from.distance(&c1) + c1.distance(&c2) + c2.distance(&to);
                    let n = ((len / max_step).ceil() as usize).clamp(1, 1000);
                    for i in 1..=n {
                        let t = i as f32 / n as f32;
                        let a = from.lerp(&c1, t);
                        let b = c1.lerp(&c2, t);
                        let c = c2.lerp(&to, t);
                        let ab = a.lerp(&b, t);
                        let bc = b.lerp(&c, t);
                        out.push(ab.lerp(&bc, t));
                    }
                    from = to;
                }
            }
        }
        out
    }

    /// Serialize back into path data.
    pub fn to_path_string(&self) -> String {
        let mut out = format!("M{} {}", fmt_num(self.start.x), fmt_num(self.start.y));
        for segment in &self.segments {
            match segment {
                Segment::Line(p) => out.push_str(&format!(" L{} {}", fmt_num(p.x), fmt_num(p.y))),
                Segment::Quad(c, p) => out.push_str(&format!(
                    " Q{} {} {} {}",
                    fmt_num(c.x),
                    fmt_num(c.y),
                    fmt_num(p.x),
                    fmt_num(p.y)
                )),
                Segment::Cubic(c1, c2, p) => out.push_str(&format!(
                    " C{} {} {} {} {} {}",
                    fmt_num(c1.x),
                    fmt_num(c1.y),
                    fmt_num(c2.x),
                    fmt_num(c2.y),
                    fmt_num(p.x),
                    fmt_num(p.y)
                )),
            }
        }
        out
    }
}

/// Format a number for path data: rounded to one decimal, without a trailing `.0`.
pub fn fmt_num(n: f32) -> String {
    let rounded = (n * 10.0).round() / 10.0;
    if rounded.fract() == 0.0 {
        format!("{}", rounded as i32)
    } else {
        format!("{rounded:.1}")
    }
}

/// Build `M…L…` path data from a polyline.
pub fn polyline_to_path(points: &[Point]) -> String {
    let mut out = String::new();
    for (i, p) in points.iter().enumerate() {
        if i == 0 {
            out.push_str(&format!("M{} {}", fmt_num(p.x), fmt_num(p.y)));
        } else {
            out.push_str(&format!(" L{} {}", fmt_num(p.x), fmt_num(p.y)));
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_lines() {
        let p = parse_path("M500 180 L290 780").unwrap();
        assert_eq!(p.start, Point::new(500.0, 180.0));
        assert_eq!(p.segments, vec![Segment::Line(Point::new(290.0, 780.0))]);
    }

    #[test]
    fn parses_implicit_and_commas() {
        let p = parse_path("M10,10 20,20 L30 30 40 40 Q1 2 3 4 C1 2 3 4 5 6").unwrap();
        assert_eq!(p.segments.len(), 5);
        assert_eq!(p.segments[4].end(), Point::new(5.0, 6.0));
    }

    #[test]
    fn rejects_bad_paths() {
        assert_eq!(parse_path(""), Err(PathError::Empty));
        assert_eq!(parse_path("L1 2"), Err(PathError::MissingMove));
        assert_eq!(
            parse_path("M1 2 L3 4 M5 6 L7 8"),
            Err(PathError::MultipleSubpaths)
        );
        assert_eq!(
            parse_path("M1 2 A3 4 0 0 1 5 6"),
            Err(PathError::UnsupportedCommand('A'))
        );
        assert_eq!(parse_path("M1 2 L3"), Err(PathError::MissingNumbers));
        assert_eq!(
            parse_path("M1 2 Z"),
            Err(PathError::UnsupportedCommand('Z'))
        );
    }

    #[test]
    fn flattens_curves() {
        let p = parse_path("M0 0 Q100 0 100 100").unwrap();
        let pts = p.flatten(4.0);
        assert!(pts.len() > 10);
        assert_eq!(*pts.last().unwrap(), Point::new(100.0, 100.0));
    }

    #[test]
    fn round_trips() {
        let p = parse_path("M1.25 2 L3 4.5 C1 2 3 4 5 6").unwrap();
        assert_eq!(p.to_path_string(), "M1.3 2 L3 4.5 C1 2 3 4 5 6");
    }
}
