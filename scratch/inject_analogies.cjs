const fs = require('fs');
let content = fs.readFileSync('src/activities/synthesis/synthesisLevelsData.js', 'utf8');

const analogies = {
  'syn-1': {
    analogy: 'Think of synthesis like an automated master architect and LEGO builder. You write a story in human-readable English (Verilog RTL); the synthesis tool reads your story, converts it into physical LEGO bricks (foundry standard cells), and ensures your castle fits within a strict room size and cost budget!',
    tip: 'Remember the Golden Rule: RTL tells the tool *what* to do, the .lib library tells it *what bricks exist*, and SDC tells it *how fast* to run.'
  },
  'syn-2': {
    analogy: 'Think of a PDK like a master recipe and baking kit from a commercial bakery. It tells you the exact oven temperatures (SPICE models), the standardized cookie cutter dimensions (Standard cells), and the safety rules (DRC rules) so your cake doesn\'t collapse!',
    tip: 'Don\'t confuse DRC with .lib: synthesis only needs .lib to pick gates; DRC is checked much later when drawing the physical wires on the silicon wafer.'
  },
  'syn-3': {
    analogy: 'Think of standard cells like train cars on tracks. Every train car has the exact same track height so they couple together seamlessly in rows, but some cars have small engines (X1) for light loads, while freight engines (X8) have massive motors to pull heavy cargo cars (high capacitance wires)!',
    tip: 'Bigger isn\'t always better: choosing INV_X8 makes that gate faster, but makes it heavier (higher input capacitance) for whichever gate is trying to drive it!'
  },
  'syn-4': {
    analogy: 'Think of a .lib file like a shipping courier\'s pricing and delivery time chart. The heavier your package (output load capacitance) and the slower the courier drives to your house (input slew), the longer your delivery takes (propagation delay)!',
    tip: 'If a gate is too slow in your timing report, check whether it\'s driving a long wire (high load cap) or receiving a sluggish, smeared signal (slow input slew).'
  },
  'syn-5': {
    analogy: 'Think of a LEF file like an apartment floorplan brochure. It doesn\'t show you the microscopic plumbing inside the walls (transistor layout); it only shows the outer walls (PR boundary), the door and plug socket locations (pins), and where you cannot place furniture (obstructions)!',
    tip: 'LEF protects foundry trade secrets: designers can place and wire gates without ever seeing the proprietary atomic transistor blueprints.'
  },
  'syn-6': {
    analogy: 'Think of SDC constraints like a strict train schedule. If the express train departs station A at 12:00 PM and must arrive at station B by 12:05 PM, your travel time budget is exactly 5 minutes. The clock uncertainty is an extra 30-second buffer in case of bad weather or train track jitter!',
    tip: 'Without create_clock, the synthesis tool thinks you have infinite time, so it creates the smallest, slowest circuit possible!'
  },
  'syn-7': {
    analogy: 'Think of ordering food for delivery. If it takes the restaurant 35 minutes to prepare and package the food before handing it to you (Input Delay), and you have a 1-hour total lunch break, your internal eating time cannot exceed 25 minutes!',
    tip: 'Always budget for external chips: a design that works perfectly inside a simulator can crash on a real PCB if input/output delays aren\'t modeled.'
  },
  'syn-8': {
    analogy: 'Think of elaboration like turning a word problem in math class (\'John has 3 apples and Mary has 5\') into raw algebraic symbols (\'x + y = z\'). Before deciding whether to compute it on paper, a calculator, or an abacus, you first write down the pure math equation!',
    tip: 'Watch out for bit-width mismatch warnings during elaboration: adding an 8-bit wire to a 16-bit register will silently drop bits if not sized correctly.'
  },
  'syn-9': {
    analogy: 'Think of Boolean optimization like simplifying a wordy sentence. Instead of saying \'If it is raining and hot, OR if it is raining and not hot\', you simply say \'If it is raining\'! It means the exact same thing, but saves breath, paper, and ink!',
    tip: 'Constant folding is free speed: any logic connected to 0 or 1 gets pruned away by the synthesis compiler before physical gates are ever touched.'
  },
  'syn-10': {
    analogy: 'Think of a transparent latch like an automatic sliding door that stays open whenever the sensor detects you. If you don\'t step out of the way, people can push through in a chaotic stampede. A flip-flop, on the other hand, is a revolving turnstile that moves exactly ONE notch only when the clock bell rings!',
    tip: 'To banish latches forever: assign a default value (out = 0;) at the very top of every combinational always @(*) block before any if statements!'
  },
  'syn-11': {
    analogy: 'Think of an AOI cell like buying a value meal at a fast-food restaurant. Instead of buying a burger, fries, and drink separately (cascading AND, OR, and NOT gates), the value meal packs everything into one single box with less packaging and lower cost!',
    tip: 'In CMOS technology, inverting gates (NAND, NOR, AOI, OAI) are naturally faster and smaller than non-inverting gates (AND, OR) because they don\'t need an extra inverter stage.'
  },
  'syn-12': {
    analogy: 'Think of Multi-Vt like sports cars versus electric commuter cars. Low-Vt (LVT) is a Formula 1 supercar: it accelerates blisteringly fast, but guzzles fuel (high leakage current). High-Vt (HVT) is a hybrid commuter car: it cruises at normal speed while using almost zero fuel. You only put the race car on the critical path!',
    tip: 'Aim to keep 80% or more of your chip using HVT cells. Only use power-hungry LVT cells on the small percentage of paths that are failing timing.'
  },
  'syn-13': {
    analogy: 'Think of STA like calculating whether an airplane flight will land on time before the connecting flight gates close. If your flight arrives at 3:15 PM (Arrival Time) and your connecting flight gate closes at 3:30 PM (Required Time), you have +15 minutes of positive slack! If you arrive at 3:35 PM, your slack is -5 minutes and you miss your connection!',
    tip: 'Slack >= 0 is the magic number of digital design. If Worst Negative Slack (WNS) is negative, your chip will experience bit errors at that clock frequency.'
  },
  'syn-14': {
    analogy: 'Think of DFT scan chains like adding diagnostic ports and check-engine sensors to a car. After the car rolls off the factory assembly line, the technician plugs in an OBD scanner to test every single piston and wire in 10 seconds before shipping the car to the customer!',
    tip: 'Design for Testability isn\'t optional: without scan chains, an ASIC with 10 million transistors would be completely impossible to test for manufacturing defects!'
  }
};

for (const [id, data] of Object.entries(analogies)) {
  const pattern = new RegExp(`(id:\\s*'${id}'[\\s\\S]*?whyItMatters:\\s*'[\\s\\S]*?',)`, 'm');
  const safeAnalogy = data.analogy.replace(/'/g, "\\'");
  const safeTip = data.tip.replace(/'/g, "\\'");
  const replacement = `$1\n      beginnerAnalogy:\n        '${safeAnalogy}',\n      beginnerTip:\n        '${safeTip}',`;
  content = content.replace(pattern, replacement);
}

fs.writeFileSync('src/activities/synthesis/synthesisLevelsData.js', content, 'utf8');
console.log('Successfully injected beginnerAnalogy and beginnerTip into all 14 synthesis levels!');
