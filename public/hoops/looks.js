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
  + 'Cougar,Wolverine,Ferret,Opossum,Aardvark,Highland cow,Water buffalo,Alpaca,Emu,Pangolin,Kiwi,Dairy cow,' + 'Iguana,Gecko,Komodo dragon,Salamander,Toad,Swan,Goose,Turkey,Vulture,Woodpecker,Bumblebee,Seagull').split(',');
export const TEAM_COLORS = { scoring: 'e4572e', playmaking: '2f6fde', defense: '6b4fd8', rebounding: '0f9aa8', athleticism: 'd99a00', iq: 'c2409a' };
export const colorOf = (t) => t?.color || (t?.region ? TEAM_COLORS[plusOf(t.region)] : '9aa3b5');
export const faceOf = (a) => (a.face != null ? a.face : [...a.id].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 5) % KINDS.length);
export const kindOf = (a) => KINDS[faceOf(a)];
export const faceUrl = (a, px, color) => { const f = faceOf(a), cell = f % 12; return `https://res.cloudinary.com/dj0spw2w8/image/upload/c_crop,x_${(cell % 4) * 362 + 8},y_${Math.floor(cell / 4) * 362 + 8},w_346,h_346/e_replace_color:${color}:70:ff00ff/c_scale,w_${px}/f_auto,q_auto/BLV%20Assets/Draft%20Hoops/Athletes/sheet-${String(Math.floor(f / 12) + 1).padStart(2, '0')}.png`; };
// Head coaches: two sheets of twelve older animals in a polo with a whistle. The polo is the same magenta, so a coach wears the team color too.
export const COACH_KINDS = 'Tortoise,Owl,Walrus,Silver fox,Wolf,Elephant,Lion,Eagle,Goat,Bulldog,Heron,Bear,Crane,Badger,Basset hound,Rhino,Raven,Orangutan,Ram,Stork,Camel,Hippo,Rooster,Sea turtle'.split(',');
export const coachFace = (c) => (c.face != null ? c.face : [...c.id].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 9) % COACH_KINDS.length);
export const coachUrl = (c, px, color) => { const f = coachFace(c), cell = f % 12; return `https://res.cloudinary.com/dj0spw2w8/image/upload/c_crop,x_${(cell % 4) * 362 + 8},y_${Math.floor(cell / 4) * 362 + 8},w_346,h_346/e_replace_color:${color}:70:ff00ff/c_scale,w_${px}/f_auto,q_auto/BLV%20Assets/Draft%20Hoops/Coaches/sheet-${String(Math.floor(f / 12) + 1).padStart(2, '0')}.png`; };
