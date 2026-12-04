# Miady 12 V dry-cell replica

Open **3D Models → Miady 12V Dry Cell** in the generator. The case is sized for one Miady MH1270 from the linked two-pack, with its factory F2 tabs facing up. Side mounting approval for this exact model could not be verified. The default battery envelope rounds up the [Miady listing dimensions](https://www.amazon.com/dp/B0BRN9L82P) to 151 × 65 × 96 mm. Measure your unit with its tabs before printing.

## Fit and printing

| Feature | Default |
| --- | ---: |
| Smooth wrap diameter | 186 mm |
| Maximum rim diameter × assembled height | 188.6 × 170 mm |
| Main wall / integral floor | 4.5 / 8 mm |
| Padding clearance at each side locator | 1.0 mm |
| Top binding post holes / center spacing | 6.6 / 40 mm |
| Binding post collar seat diameter / depth | 19.8 / 0.7 mm |
| Lid face below the rim | 3 mm |
| Six rear vents just below the upper lip | 2.4 mm diameter, 5° downward toward the outside |
| Three floor drains and underside reliefs | 2.0 mm bores, 0.9 mm deep outlets |
| Four underside mounting points | 100 × 100 mm square on center |
| Blind mounting pilots | 6.6 mm diameter × 8 mm deep |
| Wire tube bore / centerline bend radius | 6.5 / 16 mm |
| Clearance above the modeled battery, below the guides / at the F2 end | 13.2 / 47.8 mm |

Print the **snap fit coupon** to check release force and the **terminal fit coupon** to check the actual threads, collars, washers, and nut engagement. The pictured posts specify 6 mm studs and 19 mm collars. Install the black post at the engraved minus sign and the red post at the engraved plus sign. Print the body upright and the cap with its exterior face down, in the exported orientations. Export the body, lid and guide individually on a typical print bed. Check usable bed width, brim allowance, and Z height before slicing. Inspect the two strap tunnels for clear ends and keep support material off the snap fingers and out of the wire guides. The printed latch and enclosure have not been load-tested.

Use the revised lid and body together. Four flexible fingers under the recessed lid engage a groove inside the body. Catch the lid edge at the shallow rear notch and lift that side first. Press evenly around the rim to close it. Increase the generator’s **Snap fit clearance** if the coupon takes too much force to release.

Feed two nonconductive straps about 12 mm wide through the raised floor channels before lowering the battery. Add thin pads at the corner locators and on the two support rails. The straps cross the top of the battery away from the F2 tabs. The integral floor carries the battery weight. Support the cap while the leads are connected and carry the case from underneath.

The upper and lower lips have matching profiles. For mounting, select short M5 heat-set inserts specified for a 6.6 mm pilot. With the case empty, install them from the underside, then run M5 screws up through the support. Match screw length to the support thickness and insert length so the screws stop inside the 8 mm blind pockets. Verify the insert fit and keep the drain outlets clear of any gasket or adhesive.

## Wiring

```text
Battery F2 positive → insulated F2 connector → fuse → positive wire tube → red post
Battery F2 negative → insulated F2 connector        → negative wire tube → black post
```

Use fully insulated female F2 spade connectors (6.3 mm), flexible stranded wire sized for the load, insulated screw binding posts, and a fuse close to the battery positive tab. Size the fuse for the coil's measured current and the ratings of the posts, leads and connectors. Thread both wires through the curved guides before crimping the post-end ring terminals. The guide attaches to the lid's central 4 mm pilot with a short M3 heat-set insert and one screw. Leave enough slack to lift the cap and keep wires clear of the latches. Verify polarity and coil voltage before connecting the engine.

Keep the fuse holder and the insulated F2 connectors near the battery’s terminal end, outside the space directly under the two wire guides. Dry-fit the insulated terminals, fuse and service loop before snapping on the lid.

The two top posts provide battery output. Check that the small rear vents and floor drains are open after printing. The shallow underside channels let the drains reach the edge on a flat surface. Disconnect the engine, lift out the battery, and charge it upright in a ventilated area using a charger for 12 V AGM/SLA batteries. The product label instructs against charging in a sealed container and calls for keeping sparks and flames away.
