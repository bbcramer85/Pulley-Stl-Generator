# Vintage dry cell replica

Open **3D Models → Vintage Dry Cell** in the Mechanical STL Generator. The assembly export contains five separate parts. Select an individual part for a smaller print bed. Print the snap fit and hardware fit coupons first.

## Default dimensions

| Feature | Millimeters |
| --- | ---: |
| Straight case diameter / outside rim diameter | 110 / 112.6 |
| Overall height | 244 |
| Straight wrap area, circumference × height | 345.6 × 208 |
| RoyPow C86 pack housing, cross-section × length | 62.5 × 62.5 × 130.5 |
| Cradle cavity, before pads | 64.1 × 64.1 |
| Pair of terminal holes, diameter / center spacing | 6.4 / 40 |
| Bottom USB-C opening diameter / underside recess | 20.5 / 8 |
| Output tube bore / bend radius | 6.5 / 16 |
| USB-C tube bore / bend radius | 14 / 30 |
| Radial clearance at each snap cover | 0.4 |

The [RoyPow C86 manual](https://m.media-amazon.com/images/I/A1UxZBw1NHL.pdf) gives the pack dimensions and its click-on, hold-three-seconds-off control. The pack sits with its ports upward. Press the two side tabs and lift off the terminal lid to reach the factory button. Both covers come off by hand. The base carries the panel inlet and stays tethered by its cable.

## Fit and assembly

1. **Print the coupons.** The snap sample contains a slice of the actual shell and a matching cover tab. Push the cover sample home, push the tab inward from the side, then pull the sample out. Adjust **Snap fit clearance** for your printer and repeat. Use PETG or ASA for the snap parts and check for whitening or cracking after repeated cycles. The hardware sample checks the USB-C fitting and screw-terminal bushing in a 3.8 mm thick panel.
2. **Print the body, covers, guide and cradle as oriented.** The covers print with their exterior faces down. The cradle prints on its round floor. Preview the side windows and long vertical tube in the slicer. Use a brim where needed, especially on the tall shell and cradle. Keep supports out of the wire bores and snap-arm gaps. The pack and hardware fit have been checked in CAD. Print the coupons and dry-fit the actual pack, plugs and fasteners before committing to the long prints.
3. **Install the cradle.** Put two short M3 heat-set inserts into the cradle from below. Feed an approximately 12 mm wide nonconductive strap through the two floor slots with its buckle above the floor. Lower the empty cradle through the top with its charging tube facing the rear vents. From the open underside, fasten the cradle to the shell ledge with two M3 screws and washers. Check screw length against the actual insert; the modeled pilots are 4 mm diameter and about 6 mm deep.
4. **Fit and retain the pack.** Add thin compliant pads at the cradle rails and about 1 mm under the pack. Use pad thickness that takes up play without wedging the pack. Close the strap over an unused edge of the port face and keep the factory button, plug sockets and vents accessible. The cradle carries the pack independently of the snap covers. To take the pack out, open the lid, unplug both leads, release the strap and lift it out.
5. **Bring in USB-C from below.** Mount the threaded USB-C female pigtail in the base, then feed its slim internal male plug upward through the 14 mm bore into the pack bay. Verify that the actual molded plug passes the curved section. Snap the base plate in with the inlet beneath the foot rim. Support the base when opening it and leave slack inside. Lay the replica on its side or raise it to plug in the charger without loading the connector against the bench.
6. **Fit the top terminals.** Mount the insulated red and black posts in the lid. Feed the bare leads through the two curved guides, then crimp the insulated ring terminals. Fasten the guide to its lid standoff with one short M3 insert and an M3 screw. Leave enough slack to lift the lid and press the factory button. Keep the wiring clear of the snap arms and their release windows.

To open either cover, press its two opposing tabs inward through the recessed side pockets and lift at a scalloped edge. Unplug the external charge lead before opening the base. To close a cover, align its tabs with the pockets and press it to its seat until both tabs engage.

## Amazon hardware

| Part | Select and check |
| --- | --- |
| [RoyPow C86 battery](https://www.amazon.com/dp/B0D1BPCHBT) | Check the exact variant against the C86 manual before purchasing. Keep the factory battery housing and charging circuitry intact. |
| [Round panel USB-C PD pigtail](https://www.amazon.com/s?k=round+threaded+panel+mount+USB-C+female+male+PD+charging+extension+20mm) | Look for a short threaded body, a low-profile external flange, and a slim internal plug that passes a 14 mm tube. Confirm USB-C PD passthrough with the chosen charger and pack. |
| [Insulated screw binding posts](https://www.amazon.com/s?k=gold+plated+brass+insulated+screw+binding+post+6mm+panel+mount+red+black) | Measure the insulating bushings and choose posts rated for the measured coil current. |
| [Fused low-profile 12 V socket pigtail](https://www.amazon.com/s?k=12v+cigarette+lighter+fused+right+angle+male+plug+pigtail+16+awg) | Check plug height and exit direction with the lid shut. The main cavity above the pack is about 63 mm tall, with about 22 mm below the output tubes. |
| [Fixed 12 V to 6 V converter](https://www.amazon.com/s?k=DC+12V+to+6V+5A+buck+converter+fixed+6V) | For a 6 V coil, choose a converter for the measured peak load. Allow space and airflow around it. |
| [M3 inserts and metric screws](https://www.amazon.com/s?k=M3+heat+set+inserts+4mm+pilot+M3+screws) | Three short inserts total, two for the cradle and one for the terminal guide. The covers themselves use printed latches. |

## Wiring and testing

```text
USB-C charger → recessed base inlet → cradle tube → C86 USB-C PD input
12 V pack output positive → fuse → positive tube → red binding post
12 V pack output negative        → negative tube → black binding post
```

For a 6 V coil, place the fixed converter after the source fuse. Connect its inputs to the pack and its outputs to the posts. Verify polarity and voltage before connecting the engine. Confirm that the pack handles the coil's current peaks and stays on through the longest no-spark interval. Size the fuse and protect the supply against ignition transients for the measured load. Keep high-tension wiring outside the replica, leave the shell vents clear, and disconnect the engine before charging.
