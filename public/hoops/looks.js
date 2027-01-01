// Draft Hoops — how things look, shared by the phone screens and the league screen for a TV: the kinds of animal,
// the franchise colors, and the addresses of the pictures. No rules live here.
export const plusOf = (g) => Object.keys(g.floor).find((k) => g.floor[k] > 0);
export const art = (name, t) => `https://res.cloudinary.com/dj0spw2w8/image/upload/${t}/BLV%20Assets/Draft%20Hoops/Regions/${name.toLowerCase().replace(/ /g, '-')}.png`;
// Athlete pictures: twelve sheets of twelve animals, drawn once in a magenta jersey. A face is cut out of its sheet and the
// magenta is swapped for the franchise's color, so a trade or a new team color needs no new picture. Made in ChatGPT 2026-12-29.
export const KINDS = ('Bear,Owl,Otter,Fox,Wolf,Rabbit,Tiger,Raccoon,Eagle,Frog,Panda,Moose,' + 'Polar bear,Black bear,Arctic fox,Fennec fox,Snowy owl,Penguin,Lion,Panther,Kangaroo,Giraffe,Rhino,Gorilla,'
  + 'White tiger,Cheetah,Snow leopard,Lynx,Black wolf,Husky,Coyote,Hyena,Sun bear,Red panda,Koala,Sloth,' + 'Toucan,Flamingo,Parrot,Rooster,Crow,Pelican,Barn owl,Hawk,Duck,Peacock,Puffin,Ostrich,'
  + 'Deer,Zebra,Horse,Bison,Ram,Goat,Llama,Camel,Bull,Pig,Sheep,Donkey,' + 'Hippo,Elephant,Walrus,Seal,Shark,Dolphin,Octopus,Crab,Turtle,Crocodile,Chameleon,Cobra,'
  + 'Squirrel,Hedgehog,Skunk,Beaver,Badger,Mouse,Hamster,Chipmunk,Porcupine,Mole,Armadillo,Bat,' + 'Chimpanzee,Orangutan,Mandrill,Lemur,Meerkat,Mongoose,Anteater,Tapir,Platypus,Wombat,Tasmanian devil,Capybara,'
  + 'Bulldog,Dalmatian,German shepherd,Poodle,Corgi,Greyhound,Tabby cat,Siamese cat,Black cat,Maine coon,Pug,Golden retriever,' + 'Orca,Narwhal,Manatee,Sea lion,Arctic hare,Musk ox,Reindeer,Yak,Elk,Gazelle,Warthog,Okapi,'
  + 'Cougar,Wolverine,Ferret,Opossum,Aardvark,Highland cow,Water buffalo,Alpaca,Emu,Pangolin,Kiwi,Dairy cow,' + 'Iguana,Gecko,Komodo dragon,Salamander,Toad,Swan,Goose,Turkey,Vulture,Woodpecker,Bumblebee,Seagull,'
  + 'Jaguar,Bobcat,Jackal,Dingo,Honey badger,Weasel,Alligator,Tortoise,Python,Labrador,Doberman,Pit bull,' + 'Beagle,Boxer,Dachshund,Saint Bernard,Border collie,Chihuahua,Sphynx cat,Great Dane,Guinea pig,Rottweiler,Mule,Longhorn,'
  + 'Beluga,Humpback whale,Stingray,Swordfish,Seahorse,Lobster,Squid,Pufferfish,Clownfish,Piranha,Rattlesnake,Jellyfish,' + 'Gibbon,Baboon,Spider monkey,Wildebeest,Calico cat,Shiba inu,Ladybug,Prairie dog,Grasshopper,Chinchilla,Cardinal,Hummingbird').split(',');
export const TEAM_COLORS = { scoring: 'e4572e', playmaking: '2f6fde', defense: '6b4fd8', rebounding: '0f9aa8', athleticism: 'd99a00', iq: 'c2409a' };
export const colorOf = (t) => t?.color || (t?.region ? TEAM_COLORS[plusOf(t.region)] : '9aa3b5');
export const faceOf = (a) => (a.face != null ? a.face : [...a.id].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 5) % 144);   // an athlete from before pictures were dealt keeps the one it had: the first 144 only
export const kindOf = (a) => KINDS[faceOf(a)];
export const faceUrl = (a, px, color) => { const f = faceOf(a), cell = f % 12; return `https://res.cloudinary.com/dj0spw2w8/image/upload/c_crop,x_${(cell % 4) * 362 + 8},y_${Math.floor(cell / 4) * 362 + 8},w_346,h_346/e_replace_color:${color}:70:ff00ff/c_scale,w_${px}/f_auto,q_auto/BLV%20Assets/Draft%20Hoops/Athletes/sheet-${String(Math.floor(f / 12) + 1).padStart(2, '0')}.png`; };
// Head coaches: two sheets of twelve older animals in a polo with a whistle. The polo is the same magenta, so a coach wears the team color too.
export const COACH_KINDS = 'Tortoise,Owl,Walrus,Silver fox,Wolf,Elephant,Lion,Eagle,Goat,Bulldog,Heron,Bear,Crane,Badger,Basset hound,Rhino,Raven,Orangutan,Ram,Stork,Camel,Hippo,Rooster,Sea turtle'.split(',');
export const coachFace = (c) => (c.face != null ? c.face : [...c.id].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 9) % COACH_KINDS.length);
export const coachUrl = (c, px, color) => { const f = coachFace(c), cell = f % 12; return `https://res.cloudinary.com/dj0spw2w8/image/upload/c_crop,x_${(cell % 4) * 362 + 8},y_${Math.floor(cell / 4) * 362 + 8},w_346,h_346/e_replace_color:${color}:70:ff00ff/c_scale,w_${px}/f_auto,q_auto/BLV%20Assets/Draft%20Hoops/Coaches/sheet-${String(Math.floor(f / 12) + 1).padStart(2, '0')}.png`; };
// The league's map (each region a shape on a 102 x 64 board) and the court drawing: the phone and the TV screen share them.
export const MAP = {
  'Pacific Northwest': [[5, 6], [26, 6], [26, 20], [7, 22]], 'Golden Coast': [[7, 22], [18, 21], [22, 42], [10, 36]],
  'Desert Southwest': [[18, 21], [26, 20], [36, 24], [36, 44], [22, 42]], 'Rocky Mountain': [[26, 6], [42, 6], [42, 24], [36, 24], [26, 20]],
  'Great Plains': [[42, 6], [58, 6], [58, 28], [42, 28]], 'Lone Star': [[36, 24], [42, 24], [42, 28], [54, 28], [56, 46], [52, 57], [44, 47], [36, 44]],
  'Gulf Coast': [[54, 28], [58, 28], [66, 32], [70, 46], [56, 46]], 'Deep South': [[66, 32], [80, 34], [82, 42], [85, 57], [78, 47], [70, 46]],
  'Great Lakes': [[58, 6], [62, 6], [66, 11], [76, 9], [78, 20], [58, 22]], Appalachia: [[58, 22], [78, 20], [80, 34], [66, 32], [58, 28]],
  'Mid-Atlantic': [[78, 20], [84, 14], [92, 18], [86, 30], [80, 34]], 'New England': [[76, 9], [97, 4], [92, 18], [84, 14], [78, 20]],
};
export const COURT = '<svg viewBox="0 0 200 110" preserveAspectRatio="none"><rect x="1" y="1" width="198" height="108" rx="4"/><path d="M100 1v108"/><circle cx="100" cy="55" r="13"/><path d="M1 33h30v44H1M199 33h-30v44h30"/><path d="M31 43a12 12 0 0 1 0 24M169 43a12 12 0 0 0 0 24"/><path d="M1 12h10a48 43 0 0 1 0 86H1M199 12h-10a48 43 0 0 0 0 86h10"/><circle cx="9" cy="55" r="2.5"/><circle cx="191" cy="55" r="2.5"/></svg>';
// A QR code for a join link, drawn the way Jive Life's TV page draws its own (the same pinned drawer). Kept per link, and put
// into every box on the page that asks for it: <div data-qr="https://..."></div>.
const QR = {};
export async function fillQr(root = document) {
  for (const box of root.querySelectorAll('[data-qr]')) { const link = box.dataset.qr; if (!link || box.firstChild) continue;
    if (!QR[link]) { try { if (!window.qrcode) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      const q = window.qrcode(0, 'M'); q.addData(link); q.make(); QR[link] = q.createSvgTag({ cellSize: 8, margin: 0, scalable: true }); } catch { continue; } }
    if (!box.firstChild) box.innerHTML = QR[link]; }
}
