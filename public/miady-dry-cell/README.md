# Vintage dry-cell replica

Open **3D Models → Vintage Dry Cell**. Choose the closest battery size to set the case diameter, height, floor locators, and retaining clips. The default is the Miady MH1270 with the factory F2 tabs facing up. Measure the overall battery height through the tips of its tabs before printing. The presets also estimate the height of the solid battery body. Adjust **Tabs above battery body** using the difference between the overall height and the solid top edge at the middle of a long side, where the clip catches. Editing the length, width, or overall height changes the preset to **Custom**. The mounting-hole pattern updates with the case diameter.

| Preset | Battery envelope in mm, length × width × height | Reference model |
| --- | --- | --- |
| 6 V, 4.5 Ah | 71 × 49 × 107 | [Mighty Max ML4-6](https://www.mightymaxbattery.com/shop/ups-computer-backup/6v-4-5ah-sla-multipurpose-rechargeable-battery/) |
| 12 V, 5 Ah | 91 × 71 × 107 | [Mighty Max ML5-12](https://www.mightymaxbattery.com/shop/12v-sla-batteries/ml5-12-12v-5ah-battery-compatible-with-fullriver-hgl5-12a-gp1245f1/) |
| 12 V, 7 Ah | 151 × 65 × 96 | Miady MH1270 |
| 12 V, 9 Ah | 151 × 66 × 103 | [Mighty Max ML9-12](https://www.mightymaxbattery.com/shop/12v-sla-batteries/12v-9ah-battery-for-champion-power-equipment-model-46565/) |
| 12 V, 12 Ah | 151 × 99 × 102 | [Mighty Max ML12-12F2](https://www.mightymaxbattery.com/shop/12v-sla-batteries/ml12-12-12v-12ah-f2-sla-agm-deep-cycle-rechargeable-battery/) |

## Fit and printing

| Feature | Default |
| --- | ---: |
| Smooth wrap diameter | 186 mm |
| Maximum rim diameter × assembled height | 188.6 × 170 mm |
| Main wall / integral floor | 4.5 / 8 mm |
| Padding clearance at each side locator | 1.0 mm |
| Two floor-mounted battery clips | 34 mm wide per clip, 3.6 mm nominal overlap at each long edge |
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

Choose **Top lid** or **Side wall** for the pictured 12 mm latching switch. Both use a 12.4 mm hole through the panel and a 16.2 mm diameter seat recessed 0.9 mm for the 14 mm switch head. The seat has a chamfered edge. On the side mount, the retaining nut sits in a pocket inside the shell. Print the **switch fit coupon** with your switch position selected and check the fit of the switch and any washer before printing the case.

Under **Paper wrap label**, choose a design to see it on the rotatable case preview and download a PDF sized to your current case. Clear **Show label on 3D model** to inspect the bare body. Choose **US Letter sheets** for a home printer or **One-piece print shop PDF** for a large-format printer. The Letter layout centers the main artwork on sheet 1 with the joins in the background. Follow the order printed on the sheets. Print at 100% / Actual Size and measure the 1-inch square before cutting. Overlap the paper joins by 8 mm and tape them from behind. The wrap has a separate 6 mm overlap where it closes around the case. For a side switch, position the wrap with the closing seam opposite the opening and use the case to mark the cut before installing the switch.

The Columbia Ignitor and Western Electric Blue Bell have built-in reproductions. To use a TCI scan for personal printing, download its JPG and choose it under **Optional archive image**. The browser uses the scan locally.

Use the revised lid and body together. Four flexible fingers under the recessed lid engage a groove inside the body. Catch the lid edge at the shallow rear notch and lift that side first. Press evenly around the rim to close it. Increase the generator’s **Snap fit clearance** if the coupon takes too much force to release.

Choose **Body with integral floor** to inspect both battery clips in the 3D preview. Feed two nonconductive straps about 12 mm wide through the raised floor channels and add thin pads at the corner locators and on the two support rails. Lower the battery upright between the ramps until both clips spring back over the solid top edges. Check that the clips seat fully and that the pack has minimal vertical play. Secure the straps across the top away from the F2 tabs for use on vibrating equipment. To remove the battery, loosen the straps, press the two clip heads outward, and lift the battery straight up. The integral floor carries the battery weight. Support the cap while the leads are connected and carry the case from underneath.

The upper and lower lips have matching profiles. For mounting, select short M5 heat-set inserts specified for a 6.6 mm pilot. With the case empty, install them from the underside, then run M5 screws up through the support. Match screw length to the support thickness and insert length so the screws stop inside the 8 mm blind pockets. Verify the insert fit and keep the drain outlets clear of any gasket or adhesive.

## Wiring

```text
Battery F2 positive → insulated F2 connector → fuse → positive wire tube → red post
Battery F2 negative → insulated F2 connector        → negative wire tube → black post
```

Match insulated female spade connectors to the actual battery tabs (F1 is 4.8 mm and F2 is 6.3 mm). Use flexible stranded wire sized for the load, insulated screw binding posts, and a fuse close to the battery positive tab. Size the fuse for the coil's measured current and the ratings of the posts, leads and connectors. Thread both wires through the curved guides before crimping the post-end ring terminals. The guide attaches to the lid's central 4 mm pilot with a short M3 heat-set insert and one screw. Leave enough slack to lift the cap and keep wires clear of the latches. Verify polarity and coil voltage before connecting the engine.

The switch option specifies a mechanical fit. Check the switch's DC inductive-load rating before wiring it directly to an ignition coil. If that rating is unavailable or insufficient, use the switch to control a suitable DC relay and size the relay contacts for the ignition load.

Keep the fuse holder and the insulated F2 connectors near the battery’s terminal end, outside the space directly under the two wire guides. Dry-fit the insulated terminals, fuse and service loop before snapping on the lid.

The two top posts provide battery output. Check that the small rear vents and floor drains are open after printing. The shallow underside channels let the drains reach the edge on a flat surface. Disconnect the engine, lift out the battery, and charge it upright in a ventilated area with an SLA charger matched to its voltage. Keep sparks and flames away.
