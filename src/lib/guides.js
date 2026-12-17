export const projectLinks = {
  flatBeltPulley: "flat-belt-pulley",
  vBeltPulley: "v-belt-pulley",
  sprocket: "sprocket",
  straightCutGear: "straight-cut-gear",
  bevelGear: "bevel-gear",
  flywheel: "flywheel",
  shaftSpacer: "shaft-spacer",
  lineshaftHanger: "lineshaft-hanger",
  speedReductionBracket: "speed-reduction-bracket",
  miadyDryCellBattery: "vintage-dry-cell",
  headGasket: "head-gasket",
  roundIgnitorGasket: "round-ignitor-gasket",
  squareIgnitorGasket: "square-ignitor-gasket",
  dripOilerGasket: "drip-oiler-gasket",
};

const steps = {
  miadyDryCellBattery: [
    ["Check the fit", "The cutaway shows how the catches hold the battery. Select a battery size and switch location. For Custom, enter dimensions under Upright battery."],
    ["Choose a label", "Switch to the assembled view to see Field Ignitor. Choose another design, Blank wrap for a printable template or No label for the bare case."],
  ],
  flatBeltPulley: [
    ["Size the rim", "Enter the pulley diameter and overall width. Pulley crown sets how much the belt face rises at the center."],
    ["Fit the shaft", "Enter the shaft diameter and key slot width. Under Spokes, set the count to zero for a solid web."],
  ],
  vBeltPulley: [
    ["Size the pulley", "Set the outer diameter, overall width and shaft diameter."],
    ["Match the belt", "Enter the groove top width, depth and angle. Rotate the preview to check the groove and hub."],
  ],
  sprocket: [
    ["Match the chain", "Choose the chain type and tooth count. Check the pitch and roller diameter against your chain."],
    ["Fit the shaft", "Enter the shaft diameter, then check the hub width and key slot dimensions in the preview."],
  ],
  straightCutGear: [
    ["Match the mating gear", "Use the same diametral pitch and pressure angle as the other gear. Choose the tooth count for this gear."],
    ["Size the hub", "Set the face width and shaft diameter. Check the key slot and hub width before exporting."],
  ],
  bevelGear: [
    ["Define the pair", "Set Tooth count for this gear and Mating teeth for the other gear. Match the pitch and pressure angle."],
    ["Check the profile", "Set the shaft diameter and face width. Rotate the model to inspect the teeth and hub."],
  ],
  flywheel: [
    ["Personalize the rim", "Enter a name and a dedication or leave either line blank. Choose a font and adjust rim width, rim depth and spoke width."],
    ["Make a desk display", "Enable the base for a matching slotted stand. The slot follows the rim depth. Print the wheel lettering up and the stand slot up, then slide the rim into the slot."],
  ],
  shaftSpacer: [
    ["Measure the gap", "Set Length to the gap you need to fill. Enter the bore and outer diameter."],
    ["Choose the opening", "Set the key slot dimensions or enable Open C slot for a spacer with a side opening."],
  ],
  lineshaftHanger: [
    ["Size the housing", "Set the bushing hole, housing width and shaft center height."],
    ["Match the mounting holes", "Set the foot spacing and bolt hole diameter. Rotate the hanger to check the mounting face."],
  ],
  speedReductionBracket: [
      ["Size the drive", "Choose two or three shafts. Enter the bushing hole size and the pulley diameter for each shaft."],
    ["Check the spacing", "Review the shaft heights and stage offsets. Rotate the bracket to inspect the mounting holes."],
  ],
  headGasket: [
    ["Match the cylinder", "Enter the bore and outer diameters. Set the bolt count, hole diameter and bolt circle offset."],
    ["Remove extra openings", "Select any shaded water jacket port or bolt hole to remove it. Use Undo above the drawing to restore it."],
  ],
  roundIgnitorGasket: [
    ["Size the opening", "Set the circle diameter and body margin. Adjust the bolt pad radius to match the flange."],
    ["Position the holes", "Set the hole diameter and offsets. Turn on DXF dimensions to check the drawing."],
  ],
  squareIgnitorGasket: [
    ["Size the opening", "Enter the width, height and corner radius of the opening. Adjust the margins to match the flange."],
    ["Position the holes", "Set the hole diameter and offsets. Turn on DXF dimensions to check the drawing."],
  ],
  dripOilerGasket: [
    ["Measure the ring", "Enter the outside diameter in OD and the inside diameter in ID."],
    ["Check the drawing", "Turn on DXF dimensions to check both diameters and confirm the selected units."],
  ],
};

export const toolLinks = { flatBelt: "flat-belt-calculator", speed: "rpm-calculator", tractor: "tractor", "hit-and-miss": "hit-and-miss-engine" };
export const routes = { ...projectLinks, ...toolLinks };
export function pageKeyFromSlug(slug) {
  if (slug === "hit-and-miss") return "hit-and-miss";
  if (slug === "miady-dry-cell") return "miadyDryCellBattery";
  if (slug === "gaskets") return "headGasket";
  if (slug === "calculator") return "speed";
  return Object.keys(routes).find(key => routes[key] === slug);
}

function page(title, description, question, answer) {
  return { title, description, faq: [question, answer] };
}

export const pages = {
  home: page("Engine Workshop", "Design printable engine parts, draw gaskets, calculate drive speeds and explore a hand-turned hit-and-miss engine.",
    "Where should I start?", "Open Catalog to choose a part. Use Drive calculators to size a pulley or Hit & Miss Engine Model for the complete engine kit."),
  flatBeltPulley: page("Flat Belt Pulley", "Design a printable flat belt pulley with an adjustable crown, hub, keyway and spokes.",
    "How do I make a solid pulley?", "Set Spoke count to zero for a solid web. Leave Pulley crown at zero for a flat belt face."),
  vBeltPulley: page("V-Belt Pulley", "Model a grooved pulley to match a V-belt and shaft, then download the STL.",
    "Which belt measurements do I need?", "Check the top width, depth and included angle of the groove. The outside diameter may differ from the running diameter used for RPM calculations."),
  sprocket: page("Sprocket", "Choose a chain type and tooth count to design a printable sprocket with a custom hub and bore.",
    "How do I identify the chain size?", "Check the chain marking and measure the distance between adjacent pin centers. Confirm roller diameter and face width as well as pitch."),
  straightCutGear: page("Straight Cut Gear", "Design a straight cut gear with a selectable tooth count, diametral pitch and pressure angle.",
    "Which settings must match the other gear?", "Use the same diametral pitch and pressure angle. The two tooth counts can differ to change the speed ratio."),
  bevelGear: page("Bevel Gear", "Model a bevel gear using the tooth counts of both gears and the dimensions of your shaft.",
    "Does the STL include the pair?", "The file contains the displayed gear. Swap the two tooth counts and set the second shaft diameter to design the mating gear."),
  flywheel: page("Personalized Flywheel", "Design a decorative flywheel with raised lettering, curved or straight spokes and an optional desk stand. Download a printable STL.",
    "How do I get contrasting letters?", "The preview suggests a brass finish. STL files contain geometry only. Change filament above the rim or paint the raised details after printing. This model is for display only."),
  shaftSpacer: page("Shaft Spacer", "Create a ring or open spacer using your shaft diameter, outside diameter and gap length.",
    "What is the bore?", "The bore is the inside diameter of the spacer. Measure the shaft and allow for your printer’s fit tolerance."),
  lineshaftHanger: page("Lineshaft Hanger", "Lay out a lineshaft hanger with a custom bushing housing, shaft height and mounting feet.",
    "How do I size the bushing hole?", "Measure the outside of the bushing. Check the distance from the mounting face to the shaft center and the spacing of the mounting holes."),
  speedReductionBracket: page("Speed Reduction Bracket", "Preview a two- or three-shaft bracket with adjustable shaft heights, pulley diameters and stage offsets.",
    "How can I set the shaft spacing?", "Review the automatic offsets first. Edit each stage’s X offset to use your measured horizontal spacing."),
  miadyDryCellBattery: page("Vintage Dry Cell", "Build a vintage-style case for an SLA battery. Preview the catches and switch, then download the case, lid and paper wrap.",
    "Which parts do I need to buy?", "The battery, binding posts and optional switch are separate. Select a battery preset for matching product links. Check the actual dimensions before printing. Custom sizes have no battery listing."),
  headGasket: page("Head Gasket", "Draw a custom head gasket with bolt holes and water jacket ports. Remove individual openings and export a DXF.",
    "Can I remove one opening?", "Select a shaded bolt hole or port in the drawing. Undo above the drawing restores the last removal. Changing a hole or slot count resets removals of that type."),
  roundIgnitorGasket: page("Round Ignitor Gasket", "Draw a circular ignitor opening with adjustable bolt pads, margins and mounting holes.",
    "How do I check the flange shape?", "Measure the center opening and bolt pads separately. Turn on DXF dimensions and compare the hole positions with your original gasket."),
  squareIgnitorGasket: page("Square Ignitor Gasket", "Create a DXF for a square or rectangular ignitor opening with rounded corners and adjustable mounting holes.",
    "Can I use a rectangular opening?", "Yes. Set the width and height independently, then adjust the corner radius and margins."),
  dripOilerGasket: page("Drip Oiler Gasket", "Enter the inside and outside diameters to make a ring gasket drawing for a drip oiler.",
    "How wide is the ring?", "Subtract the inside diameter from the outside diameter and divide by two. Both measurements must use the same units."),
  flatBelt: page("Flat Belt Length Calculator", "Find the finished belt length or shaft spacing for two pulleys in an open or crossed drive.",
    "What length should I cut?", "The finished length is the path around both pulleys. Add only the extra material your joint requires. Check your belt supplier’s instructions for stretch, tension and splice requirements."),
  speed: page("Ice Cream Mixer Drive", "Calculate mixer RPM across pulley and gear stages and size a pulley for a target speed.",
    "Can I print the calculated pulley?", "Open Size and design pulleys. Choose a belt stage and pulley style, then select Design driver pulley or Design driven pulley for a supported diameter."),
  tractor: page("Tractor Drive", "Estimate tractor ground speed from engine RPM, pulley and gear stages, and wheel diameter.",
    "Which diameter sets the ground speed?", "Use the drive wheel’s outside diameter and choose inches or millimeters. The result is an estimate that does not account for wheel slip."),
  "hit-and-miss": page("Hit & Miss Engine Model", "Explore a hand-turned engine model in gear, cutaway and exploded views. Download all 31 printable parts and the assembly guide.",
    "What comes in the ZIP?", "The ZIP contains the printable parts and assembly instructions. Check the assembly guide for the screws and bearings you’ll need separately."),
};

const driveSteps = [
  ["Set the speed", "Set engine RPM. Tap a pulley in 3D or type its diameter in inches under Driver or Driven. The speed updates as you type."],
  ["Build the drive", "Add or remove belt and gear stages. For gears, enter the pitch diameters."],
];
export function instructions(key, mobile) {
  if (key === "home") return [
    ["Choose a project", "Select a part from Catalog or open a drive calculator."],
    ["Customize it", "Set the measurements and review the preview. Open How to use for project-specific help."],
    ["Keep the design", "Copy the link to reopen your settings or download the STL or DXF for your part."],
  ];
  if (key === "flatBelt") return [
    ["Measure the pulleys", "Use the running diameter at the belt centerline on each pulley. Outside diameters give an estimate for thin belts."],
    ["Choose the layout", "Open belts turn both pulleys the same way. Crossed belts reverse the driven pulley."],
    ["Find the missing dimension", "Enter shaft center distance for belt length, or choose Center distance and enter a finished loop length. Splice allowance only affects cut length."],
  ];
  if (key === "speed") return [...driveSteps, ["Check mixer speed", "Compare the result with your target RPM range. Open Size and design pulleys to solve for a diameter."]];
  if (key === "tractor") return [...driveSteps, ["Check ground speed", "Set the wheel diameter and units, then read the estimated speed in mph."]];
  if (key === "hit-and-miss") return [
    ["Explore the engine", "Watch the model cycle through the views or choose a view to pause the tour."],
    ["Inspect the parts", "Use the cutaway to see inside and the exploded view to see where each part fits."],
    ["Get the files", "Choose Download all parts + instructions for the ZIP or Assembly instructions for the PDF."],
  ];
  if (key === "flywheel") return [...steps[key], ["Save the parts", "Choose Both and download the ZIP for separate wheel and stand STL files. Choose Wheel STL or Stand STL to save just one."]];
  const format = key === "miadyDryCellBattery" ? "ZIP" : key.endsWith("Gasket") ? "DXF" : "STL";
  const save = mobile === true ? `Tap Download ${format}, then Save ${format}.`
    : `Click Download ${format}.` + (mobile === false ? "" : ` On a phone, tap Save ${format} when ready.`);
  return [...steps[key], key === "miadyDryCellBattery"
    ? ["Save your files", save + " Unzip the STL and label PDF. Print the label at actual size. With No label selected, use Download STL. The complete project ZIP includes separate body and lid files plus instructions."]
    : [format === "DXF" ? "Save the drawing" : "Save the print file", save]];
}

export function questions(key) {
  const items = [pages[key].faq];
  if (key === "speed" || key === "tractor") {
    if (key === "tractor") {
      items.push(["What do the axle gears do?", "The two equal gears turn the rear axle in the opposite direction without changing wheel RPM. Uncheck Axle gears for a direct drive. A twisted belt or another gear pair also reverses direction."]);
    }
    items.push(["How do I position the shafts?", "Choose Layout. Drag a numbered pulley sideways to change shaft centers, or toward the front to extend the shaft. Enter Centers and Offset in inches for precision. The gears stay meshed."]);
    items.push(["How do I read the layout?", "Centers is the distance between adjacent shafts. Offset moves an aligned pulley pair forward from the zero plane. Shared pulleys are drawn at least 5 inches apart. Shaft span is measured from pulley center to pulley center. Add hub and bearing allowances before cutting. Save PDF gives you the dimensions and estimated belt lengths."]);
    items.push(["Can I save the animation?", "In 3D, select Save video and keep this tab open until the download is ready. The video shows driver and driven diameters, each stage ratio and the running total. Gear sizes are pitch diameters. Save drive configuration keeps an editable setup in this browser. Copy link lets you reopen it on another device."]);
    items.push(["How do I inspect the drive?", "Drag the 3D model to turn it. Use Pause to inspect a pulley or Twist to cross a belt. In Diagram, tap a driven pulley to twist its belt."]);
    items.push(["Is the model to scale?", "The preview simplifies very large and small sizes and slows the motion for visibility. The speed calculation uses your entered dimensions and RPM."]);
  }
  if (key === "miadyDryCellBattery") {
    items.push(["What does the STL include?", "Assembled case, Cutaway and Print layout export the full body with both catches, all four corner guides and the lid. Choose Body or Snap terminal lid to export just that part. Hardware is shown for reference."]);
  }
  if (key === "hit-and-miss") items.push(["How do I move the model?", "Drag to orbit. Scroll or pinch to zoom."]);
  if (projectLinks[key]) {
    items.push(["How do I move the preview on my phone?", key.endsWith("Gasket")
      ? "Pinch to zoom. Drag to pan. Double-tap to reset."
      : "Pinch to zoom. Drag to rotate. Double-tap to reset."]);
    items.push(["Can I use metric measurements?", "Yes. Choose Inch or Metric in Part settings. Changing units keeps the same physical dimensions."]);
    items.push(key.endsWith("Gasket")
      ? ["How do I check the DXF scale?", "Open the drawing in CAD using the selected units. Verify a known diameter and print at actual size if making a paper template."]
      : ["What units should I use in my slicer?", "Import the STL in millimeters, even if you designed in inches. Check a known dimension before printing."]);
  }
  if (!["speed", "tractor", "flatBelt"].includes(key)) items.push(["Where is my download?", "Check Downloads in your browser or Files app. If Facebook doesn’t save the file, open the design in Chrome or Safari and try again."]);
  if (key !== "hit-and-miss") items.push(["How do I keep my settings in another browser?", "Use Copy link and paste the link into the other browser. Anyone with the link can see the settings." + (key === "miadyDryCellBattery" ? " Uploaded artwork stays on your device. Select it again in the new browser." : "")]);
  return items;
}

export const origin = "https://crankincramers.com";

export function pageMetadata(key) {
  const { title, description } = pages[key];
  const url = origin + "/" + (routes[key] || "");
  const image = origin + "/share/" + (routes[key] || "workshop") + ".jpg";
  const steps = instructions(key);
  const faq = questions(key);
  const graph = [
    { "@type": "HowTo", name: title, description, url, image,
      step: steps.map(([name, text], i) => ({ "@type": "HowToStep", position: i+1, name, text })) },
    { "@type": "FAQPage", mainEntity: faq.map(([name, text]) => ({
      "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text },
    })) },
  ];
  const og = { type: "website", site_name: "Crankin' Cramer's", title, description, url, image,
    "image:width": "1200", "image:height": "630", "image:type": "image/jpeg", "image:alt": title + " preview" };
  return { title, description, url, og, steps, faq, data: { "@context": "https://schema.org", "@graph": graph } };
}
