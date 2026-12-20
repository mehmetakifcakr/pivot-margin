# Pivot Margin

[![Geometry checks](https://github.com/mehmetakifcakr/pivot-margin/actions/workflows/ci.yml/badge.svg)](https://github.com/mehmetakifcakr/pivot-margin/actions/workflows/ci.yml) · [MIT](LICENSE) · Vanilla JavaScript

**Can every allowed build of your four-bar linkage complete a crank revolution?** Enter four pin-to-pin lengths and their tolerances. Inspect a set of dimensions that realizes the worst margin, then try a change to one link.

[![Pivot Margin showing the example linkage and its redesign](preview.svg)](https://mehmetakifcakr.github.io/pivot-margin/)

[Open the lab](https://mehmetakifcakr.github.io/pivot-margin/) · [Jump to the failing assembly](https://mehmetakifcakr.github.io/pivot-margin/?angle=180&amp;view=worst)

## A 60-second experiment

1. Open **Near miss**. At nominal dimensions, the closest approach to a closure limit is **+1 mm**.
2. Select **Inspect worst case at 180°**. With ±0.5 mm on each link, the fixed span and crank can total **156 mm**, while coupler and rocker reach only **155 mm**. No assembly closes at that angle for those lengths.
3. Select **Try 120 mm coupler**. The worst margin becomes **+24 mm**. Flip the assembly or scrub the plot to check how the motion changes. Undo restores the original design.
4. Export the 361-row CSV. At 180°, verify the original case using the four witness columns, in order **120.5, 35.5, 94.5, 60.5 mm**.

The worst-at-angle view can select different dimensions at each angle. Each row represents one possible assembly. Use nominal mode with fixed dimensions to follow one physical build. A copied URL includes your dimensions, angle, branch and view. Computation runs locally in the browser.

## When link lengths are fixed

In **Near miss**, choose **Try ±0.24 mm cap** under **Keep link lengths**. The nominal minimum stays at +1 mm. The worst minimum rises from −1 mm to **+0.04 mm**. Select **Undo change** to restore all four original tolerances.

The tool finds the largest common cap in 0.01 mm steps that leaves more than 1e-8 mm of margin. It replaces each tolerance with the smaller of its current value and the cap. A smaller cap restricts the set of possible assemblies, so binary search can find the boundary. For this example, four tolerances of ±0.25 mm consume the entire 1 mm reserve and leave the linkage singular at 180°.

If the nominal design already fails, tightening symmetric tolerances cannot remove that design from the allowed set. If the smallest positive step fails, the tool reports the resolution limit. The cap is a geometric comparison only. Check manufacturing capability and the required working clearance separately.

## Model

Let **g** be the fixed span AD, **a** the crank AB, **b** the coupler BC and **c** the rocker CD. The angle is measured counterclockwise from AD. All dimensions are positive, independent closed intervals in millimetres.

```text
d = |BD| = sqrt(g² + a² − 2ga cos θ)
margin = min(d − |b − c|, b + c − d)
```

Positive margin means two circle intersections. Zero is singular. A negative value gives the gap magnitude. The reported margin is a geometric length, not a load rating or a probability.

### Why the continuous result needs only two angles

For every fixed pair of positive g and a, d is smallest at 0° and largest at 180°. Write t for a symmetric tolerance, L for the smallest possible diagonal and H for the largest.

```text
L = max(0, |g − a| − tg − ta)
H = g + a + tg + ta
fold margin  = L − |b − c| − tb − tc
reach margin = b + c − tb − tc − H
```

The smaller margin determines the full-turn result. Each bound is attainable because the four intervals vary independently. For the 1° plot the solver minimizes squared distance over a rectangle by checking the projections onto its four edges and the corners. A convex quadratic reaches its maximum at a corner. Checking corners alone for the minimum can miss an interior edge point.

### Changing one link

Keeping the other three links and all tolerances fixed, the strictly feasible nominal coupler interval is

```text
max(H − c, c − L) + tb + tc < b < c + L − tb − tc
```

The midpoint balances the limiting margins. The UI clips it to 1–1000 mm, rounds to 0.01 mm and offers it only if it remains strictly feasible. The sample gives 96 < b < 144 mm. A different output path may make this redesign unsuitable.

## Scope and reproduction

This model assumes planar rigid links, ideal pivots and unrestricted rotation. It excludes collisions, backlash, motor torque, deflection and correlated dimensions. The solver treats values within 1e-8 mm of zero as singular. Drawing and plot samples are illustrative. Validate designs on the bench before use.

Run locally with Python 3 and open http://127.0.0.1:8080/ in a modern browser:

```sh
git clone https://github.com/mehmetakifcakr/pivot-margin.git
cd pivot-margin
python3 -m http.server 8080 --bind 127.0.0.1
```

Run `node --test test.js` with Node 22 or 24. No package installation is required. Tests cover both assembly branches, interior extrema, tangencies, invalid dimensions and 10,000 deterministic sampled comparisons. Run `node preview.js` to regenerate the illustration.

## Contributing

A useful issue includes a design link, the angle, the expected geometry and the observed result. For solver changes, include a small numerical regression case. Synthetic examples and implementation were developed with AI assistance.
