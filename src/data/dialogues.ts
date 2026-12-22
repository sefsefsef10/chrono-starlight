import type { DialogueChoice, DialogueDef, DialogueNode, Effect, Mood, PortraitId } from '../types';

const names: Record<PortraitId, string> = {
  vesper: 'Vesper', pip: 'Pip', lyra: 'Lyra', mayorOdile: 'Odile', tinkerBram: 'Bram',
  bakerNoll: 'Noll', childWren: 'Wren', keeperSol: 'Sol', farmerHesk: 'Hesk',
  druidMoss: 'Moss', smithEda: 'Eda', scribeIlo: 'Ilo', hologramAda: 'Ada', droneQ: 'Q',
  pilgrimVey: 'Vey', cat: 'Judge', cinderhorn: 'Cinderhorn', aethelgard: 'Aethelgard',
  kronovore: 'Kronovore', narrator: 'Sunhearth',
};
export const dialogues: Record<string, DialogueDef> = {};
const flag = (flag: string): Effect => ({ type: 'setFlag', flag });
const give = (itemId: string): Effect => ({ type: 'giveItem', itemId });
const take = (itemId: string): Effect => ({ type: 'takeItem', itemId });
const shop = (shopId: string): Effect => ({ type: 'openShop', shopId });
const toast = (text: string): Effect => ({ type: 'toast', text });
const choice = (text: string, ...effects: Effect[]): DialogueChoice => ({ text, effects });
const fight = (encounterId: string) => [choice('Fight', { type: 'battle', encounterId }), choice('Come back later')];
function say(portrait: PortraitId, text: string, mood: Mood = 'neutral', effects?: Effect[], choices?: DialogueChoice[]): DialogueNode {
  return { speaker: names[portrait], portrait, text, mood, effects, choices };
}
function scene(id: string, ...lines: DialogueNode[]) {
  const nodes = Object.fromEntries(lines.map((line, i) => [String(i), { ...line, next: !line.choices && i + 1 < lines.length ? String(i + 1) : undefined }]));
  dialogues[id] = { id, start: '0', nodes };
}
const note = (id: string, text: string) => scene(id, say('narrator', text));

scene('intro',
  say('vesper', 'Five fifty-nine. I’m on time. Something’s terribly wrong.', 'surprised'),
  say('pip', 'The Pendulum stopped. Also, your pocket is playing the harp.', 'surprised'),
  say('lyra', 'Hello? I followed that little Astrolabe here from 2300. Is this where the sun comes up?'),
  say('vesper', 'Usually. Who took the bite out of the sky?', 'angry'),
  say('lyra', 'Kronovore. It eats the hours between dawns. Take me to the Spire. I’d like to see one before they’re gone.', 'determined'),
  say('pip', 'Three of us, three dawns. Use the Pocket Astrolabe to shift to 600. Moss knows a way across the Terrace.', 'happy'));
scene('seedGift',
  say('druidMoss', 'Going to the Spire? You’ll need a bridge. Hold out your hand.', 'happy'),
  say('vesper', 'That’s a seed.'),
  say('druidMoss', 'You’re holding it four hundred years too early. Take the road up-right. Plant it by the Terrace gorge here in 600.',
    'happy', [give('sunSeed'), flag('sunSeedObtained'), toast('Sun Seed received')]));
scene('plant',
  say('lyra', 'It says “full sun” on the packet.', 'sad'),
  say('vesper', 'We owe it one.', 'determined', undefined, [
    choice('Plant the Sun Seed', take('sunSeed'), flag('sunSeedPlanted'), toast('Shift to 1000 to cross the canopy.')),
    choice('Keep it for now'),
  ]));
note('bare', 'A warm hollow, just the size of a fist. Ask Moss in Sunhearth, 600, for a seed.');
note('sprout', 'Two leaves hold hands over the water. Shift to 1000 to see what they become.');
note('tree', 'In the bark, four hundred rings around a thumbprint. Follow the branches to Cinderhorn.');
note('bark', 'A glassy branch points across the gorge toward a high shrine. Look for the mushroom on the far bank.');
scene('shrine',
  say('lyra', 'A slot for a coin. The inscription says, “Spend a minute here.”'),
  say('pip', 'I have counted to sixty. I would like to do it again.', 'happy', [flag('shrineClaimed'), give('firstLight'), toast('Found First Light')]));
note('road', 'Up-right to Sunseed Terrace. Travelers without a bridge should consult Moss in the square, four centuries ago.');
note('plantHint', 'Gorge closed until further notice. Plant Moss’s seed on this bank in 600. Allow four centuries for further notice.');
note('cross', 'Cross the canopy in 1000. The Rust-Warden holds the gate beyond.');
note('passed', 'Gate open. Across the gorge for the Spire. Back down the road for the mill.');
note('rustLock', 'Horn-shaped lock. Challenge Cinderhorn on this bank in 1000.');
scene('youngHorn',
  say('pip', 'That ox is built like a bank vault. I suggest level 5. Try the smaller foes on both banks, or rest on the bench to bring them back.', 'surprised',
    undefined, [{ text: 'Challenge anyway', next: '1' }, choice('Train first')]),
  say('cinderhorn', 'Toll is one hot loaf. Or the hand that came to take my gear.', 'angry', undefined, fight('cinderhorn')));
scene('cinderhorn',
  say('cinderhorn', 'Toll is one hot loaf. Yesterday’s will do.', 'angry'),
  say('vesper', 'Mill’s broken. Some great ox ran off with the gear.'),
  say('cinderhorn', 'I kept it warm for them. Why didn’t they come?', 'sad', undefined, fight('cinderhorn')));
scene('hornDown',
  say('cinderhorn', 'I’ll wait here. Bring the heel, if nobody wants it.', 'sad'),
  say('pip', 'The Spire gate is open. Fit this gear to the Sunhearth mill in 1000 first. Its power will crack the Chrono Shield.', 'determined'));
note('missingGear', 'A gap with teeth all around it. Deep hoofprints lead to the Terrace in 1000.');
scene('repair',
  say('pip', 'I know this gear. We were poured in the same pot.', 'surprised'),
  say('pip', 'Hello, big sister. Let’s make some wind.', 'happy', undefined, [
    choice('Fit the gear', take('windmillGear'), flag('windmillFixed'), toast('Spire shortcut powered. Chrono Shield weakened.')),
    choice('Wait'),
  ]));
note('turning', 'With every turn the sails say shush. From inside, the flour says poof.');
note('still', 'No wind for thirteen centuries. Try repairing the mill in 1000.');
note('hum', 'The sails fell off centuries ago. Deep in the hill a wheel still sings along with the Spire.');
scene('findSpring',
  say('pip', 'That bird’s nest has excellent tension.', 'surprised'),
  say('vesper', 'The Pendulum Spring. Empty nest, thank goodness. Let’s get it to Bram in 1000.', 'happy',
    [flag('pendulumSpringFound'), flag('wrenAsked'), give('pendulumSpring'), toast('Found the Pendulum Spring')]));
scene('returnSpring',
  say('tinkerBram', 'My spring! Wren said it flew out the window. I said springs can’t fly.'),
  say('pip', 'It raised a family.', 'happy'),
  say('tinkerBram', 'I owe that kid a very good apology. Once the mill turns, see Odile in the square.', 'determined',
    [take('pendulumSpring'), flag('springReturned'), toast('Spring returned to Bram')]));
scene('restore',
  say('mayorOdile', 'The spring’s in. The mill’s turning. We’re ready for six o’clock. Even put the kettle on.', 'happy'),
  say('vesper', 'Is that the key to the village?', 'surprised'),
  say('mayorOdile', 'Every door in it. You three live here now. Come home after the Spire.', 'happy',
    [flag('villageRestored'), give('houseKey'), toast('Received Key to Every Door')]));
scene('wrenFound', say('childWren', 'You caught it? Please show Bram. And tell him I wasn’t winding it THAT tight.', 'surprised'));
scene('wrenSafe', say('childWren', 'Bram said sorry. Took him three tries. He kept trying to fix my shoes instead.', 'happy'));
scene('clock', say('vesper', 'Five fifty-nine. That little hand’s getting tired.', 'sad'));
scene('bench', say('narrator', 'Someone has polished a little place on the seat for Pip.', 'happy', [{ type: 'openSave' }]));
scene('well', say('lyra', 'Three reflections. Same awful fringe.', 'surprised', undefined, [
  choice('Verdant Dawn • 600', { type: 'shiftEra', era: 'e600' }),
  choice('Golden Dawn • 1000', { type: 'shiftEra', era: 'e1000' }),
  choice('Starlit Dawn • 2300', { type: 'shiftEra', era: 'e2300' }), choice('Stay'),
]));
scene('dojo', say('keeperSol', 'Hit when the ring closes. Parry on each beat. Straw takes no offense. Flee when you’ve had enough.', 'determined',
  undefined, [choice('Spar', { type: 'dojo' }), choice('Bow to the straw', toast('The straw bows back.'))]));

note('directions', 'Pendulum up-right, then down-right at the falls. Outer aisles stay open. The keeper hears challenges in 600.');
note('barrier', 'No current. Follow either side aisle, or fit the gear to the Sunhearth mill in 1000 to power this path and weaken Kronovore.');
note('power', 'Current steady from Sunhearth Mill. Chrono Shield failing. The center path is open.');
note('orbits', 'One small brass planet has a small brass moon. The moon has a much smaller moon, attached with jam.');
note('engine', 'A thin copper line runs from the windmill to the Spire in 2300. The label reads “In case of forever.”');
note('weight', 'The great Pendulum weighs as much as a town. A child could move it with a push.');
note('later', 'A bite out of the floor. The teeth marks get deeper in 2300.');
note('pastFalls', 'Under the falls in 600, three runes lead up-left to Aethelgard. Bring a steady hand and about ten levels.');
note('falls', 'Pass behind the curtain. Jump up-left from rune to rune. The keeper waits beyond the third.');
note('rune1', 'One. Say your name into the water. Jump up-left.');
note('rune2', 'Two. Listen for the name that answers. Jump up-left.');
note('rune3', 'Three. Remember it.');
scene('aethelgard',
  say('aethelgard', 'I keep the names of those who step into this river. Shall I keep yours?'),
  say('lyra', 'Even if I was born seventeen hundred years downstream?', 'surprised'),
  say('aethelgard', 'Little fish, which way do you think a river runs?', 'happy', undefined, fight('aethelgard')));
scene('riverDown',
  say('aethelgard', 'Vesper. Pip. Lyra. There. If you ever forget who you are, put your ear to a shell.', 'happy'),
  say('lyra', 'The falls know my name. Let’s go teach it to Kronovore. Under the Pendulum in 2300.', 'determined'));
scene('shield', say('pip', 'Full Chrono Shield! Fix the Sunhearth mill in 1000 to weaken it. If we win here, our trip ends.', 'surprised',
  undefined, [{ text: 'Face Kronovore', next: '1' }, choice('Go back')]),
  say('kronovore', 'Let the day stay good a little longer.', 'sad', undefined, fight('kronovore')));
scene('kronovore',
  say('kronovore', 'There is a minute when the house is warm and everyone you love is still asleep inside it. I kept that one.', 'sad'),
  say('vesper', 'You kept them from waking up.', 'angry'),
  say('lyra', 'I want to hear them come down the stairs.', 'determined', undefined, [
    choice('Fight and finish the journey', { type: 'battle', encounterId: 'kronovore' }), choice('Go back'),
  ]));

// Each resident has a line for the original square, the tree, the open gate,
// the turning mill and the restored village. Shops stay open in all five states.
function resident(id: string, portrait: PortraitId, lines: [string, string, string, string, string], effects?: Effect[]) {
  const stages = ['', 'Tree', 'Horn', 'Mill', 'Restored'];
  lines.forEach((text, i) => scene(id + stages[i], say(portrait, text, i >= 3 ? 'happy' : i === 2 ? 'surprised' : 'neutral', effects)));
}
resident('moss', 'druidMoss', [
  'Take the road up-right to the Terrace. Plant on the near bank, here in 600. Roots are dreadful swimmers.',
  'Your tree just sent a root under my house. I think it’s waving. Try the canopy in 1000.',
  'The ox has stopped stamping. The worms are putting their pictures back up.',
  'The worms say there’s a new sound underground. Is that your mill?',
  'Roots hear everything. This morning mine heard a little girl forgive herself.',
]);
resident('eda', 'smithEda', [
  'I put a little hole in every tool. Gives the rust a way out.',
  'That tree grew right through my fence. I’ve decided to call it a gate.',
  'Cinderhorn let go of the gear? He slept with it under his chin.',
  'Your mill turns sweetly. I made the axle. And, several times, my thumb.',
  'I put a little hole in every key. Tie a string through yours. Home’s easy to lose.',
], [shop('eda')]);
scene('measure',
  say('scribeIlo', 'For the record, how tall is your brass friend? I’ve got half a line left.', 'neutral', [flag('pipMeasured')], [
    choice('One mighty hand', toast('Ilo underlines “mighty” twice.')),
    choice('Exactly three inches', flag('smallPrint'), toast('Ilo adds a very small footnote.')),
  ]));
scene('correction',
  say('hologramAda', 'An update on the giant Pip. A footnote gives his height as three inches. We regret the error.', 'sad'),
  say('pip', 'At last. Historical accuracy.', 'happy'),
  say('hologramAda', 'We will begin shrinking the village to scale immediately.', 'determined', [flag('correctionRead')]));
resident('ilo', 'scribeIlo', [
  'I draw the pictures first. Otherwise the facts crowd out the dragons.',
  '“With one mighty hand, Pip planted a forest.” Accurate within a forest.',
  '“The ox yielded to the giant Pip.” Paper costs money. I left out the little ones.',
  '“With a sneeze, Pip set the mill in motion.” Do machines sneeze? Too late.',
  '“And Pip made a home.” That bit I saw for myself.',
]);
resident('odile', 'mayorOdile', [
  'Moss has bridge seeds. Shift to 600 right here. Bram sells supplies to the left. The scarecrow down-right teaches parries.',
  'Across your tree in 1000, there’s an ox with a mill gear. Mind the hot end. Both ends.',
  'Take that gear uphill to the mill. I’d like to see our sails turn before you face Kronovore.',
  'We have wind. Bram still needs the spring. Ask Wren by the stall, gently.',
  'The kettle’s on. Bring back a sunrise from the Spire in 2300. Take your time. We have some now.',
]);
resident('bram', 'tinkerBram', [
  'Clock won’t go without its spring. Wren knows something. I can tell by the way she’s sweeping the grass.',
  'A bridge you can grow. Think you could plant me a dozen screws?',
  'Gear goes in the mill uphill. If it fights you, turn it the other way.',
  'Windmill’s humming in B flat. Everything I make hums in B flat. Even my sandwiches.',
  'Wren’s first day as my apprentice. She’s already promoted me to assistant.',
], [shop('bram')]);
resident('wren', 'childWren', [
  'Um. I wound the spring and it went ping. Toward the mill. Could you look by the wreck in 2300? I’m scared of how far it went.',
  'Your tree grew up so fast. Did my spring grow up too? Look by the broken mill in 2300.',
  'That ox lost a gear? I lost a spring. Maybe mine’s by the ruined mill in 2300. Please look?',
  'I can hear the mill! Do you think my spring can hear it too? Look by the wreck in 2300.',
  'I get to ring the first bell. If it’s too loud, that’s how happy I am.',
], [flag('wrenAsked')]);
resident('noll', 'bakerNoll', [
  'No flour. I’m selling the holes from yesterday’s rolls. Buy two and the third is also missing.',
  'A tree across the gorge! I’ll take six bushels of whatever it grows. Unless it’s more trees.',
  'Cinderhorn wants the heel? Tell him I saved both. I know what it’s like to stand all day.',
  'First loaf out! One heel for the ox. One for his walk home.',
  'Wren ordered a cake shaped like a spring. Wonderful child. It’s mostly holes.',
]);
resident('sol', 'keeperSol', [
  'See the scarecrow? Press just as a blow lands. He’ll give you honest feedback. Mostly straw.',
  'Jump onto a roaming foe. Your whole crew gets first crack. Scarecrow taught me that.',
  'Three Echoes buys a shift in battle. In 600 you heal each turn. Good place to catch your breath.',
  'In 2300, techs cost half the magic. Scarecrow calls that a wholesale beating.',
  'I asked the straw man to retire. He’s outstanding in his field. He won’t come in.',
]);
resident('hesk', 'farmerHesk', [
  'No wind. Been standing here with a wet shirt on for two hours.',
  'That big tree’s blocking my breeze. Yes, I know what I said before.',
  'Got the gear? Mill’s just up there. I can wring this shirt out over the wheel if it needs help.',
  'Wind! I’ve pinned the shirt to the sails. There it goes. There it goes.',
  'See that little flag on the mill? Used to be a shirt. I’m mayor of the wind now.',
]);
resident('cat', 'cat', [
  'Mrrp. (The court will hear your case after breakfast.)',
  'Mrrp. (The tree is guilty of harboring birds.)',
  'Mrrp. (The ox is free to go. Leave the butter.)',
  'Mrrp. (The moving shirt is in contempt of court.)',
  'Prrrr. (All sentences commuted to breakfast.)',
]);
resident('ada', 'hologramAda', [
  'Welcome to the Pip Memorial Market. Built on the footprint of the brass giant. Just the left foot.',
  'The giant planted this forest with one hand. Please stop asking where he put the other one.',
  'Here the giant Pip carried an ox on his head. Admission includes a small commemorative ox.',
  'Legend says Pip sneezed the mill to life. Our festival sells out of pepper every year.',
  'We found a key marked Pip. So small. We’re going to have to redo the entire museum.',
]);
resident('q', 'droneQ', [
  'Lost property. One sun, last seen going down. One spring, last seen by the old mill.',
  'An entire tree has appeared in lost property. Please collect it in sections.',
  'Found one ox collar. Name tag reads “Cinnamon.” Classified.',
  'The mill is humming. I have marked the wind as found.',
  'Found one address for three people. Returning it to sender.',
], [shop('q')]);
resident('vey', 'pilgrimVey', [
  'My grandmother grew up on stories about shadows. Imagine a little dark you get to take everywhere.',
  'Star-bark spans the Terrace. Across it, a mushroom lifts you to a shrine. Take a minute there.',
  'Kronovore waits under the Spire pendulum. Fix the old mill in 1000 before you go.',
  'The Spire lights are on. Now you can cross straight through the middle.',
  'I’ve been practicing. When the sun gets here I’m going to wave at the ground.',
]);
