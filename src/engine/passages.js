export const passages = [
  {
    id: 'morning-train',
    text: 'the morning train rattled past the old mill and followed the river into town while pale lights flickered on in the houses among the trees',
  },
  {
    id: 'tide-pools',
    text: 'we took the narrow path down to the beach where the retreating tide had left little pools of clear water shimmering between the rocks',
  },
  {
    id: 'corner-bookshop',
    text: 'the owner of the corner bookshop carried a chair outside on quiet afternoons and read in the shade until the streetlights came on',
  },
  {
    id: 'rain-at-cabin',
    text: 'rain began just as we reached the cabin so we left our muddy boots by the door and listened to the steady drumming on the roof',
  },
  {
    id: 'august-apples',
    text: 'by the end of august the orchard was heavy with fruit and we filled three baskets for the neighbors before saving a few for a pie',
  },
  {
    id: 'night-market',
    text: 'the night market glowed with paper lanterns as vendors fried dumplings and poured sweet tea for a restless crowd of hungry travelers',
  },
  {
    id: 'lighthouse-keeper',
    text: 'every evening the lighthouse keeper climbed the spiral staircase to polish the enormous lens and scan the horizon for drifting ships',
  },
  {
    id: 'desert-crossing',
    text: 'the caravan crossed the desert before sunrise because the scorching wind would soon erase every footprint and hide the only trail',
  },
  {
    id: 'violin-maker',
    text: 'the violin maker tapped each slab of maple with her knuckle and listened closely for the bright ringing note that promised a fine instrument',
  },
  {
    id: 'glacier-hike',
    text: 'our guide tested the glacier with a long pole and led us around deep blue cracks that seemed to swallow the light completely',
  },
  {
    id: 'chess-park',
    text: 'two retired sailors played chess in the park each thursday and argued cheerfully about every sacrifice long after the game had finished',
  },
  {
    id: 'beekeeper',
    text: 'the beekeeper moved slowly among the wooden hives and lifted out golden frames of honey while thousands of bees hummed around his gloves',
  },
  {
    id: 'clock-tower',
    text: 'a team of mechanics spent the whole winter repairing the clock tower and cheered when its massive bronze bell finally rang across the square',
  },
  {
    id: 'space-station',
    text: 'astronauts aboard the station watch sixteen sunrises a day and exercise for hours to keep their muscles strong without the pull of gravity',
  },
  {
    id: 'coral-reef',
    text: 'a curious octopus squeezed through a gap in the coral and changed color twice before vanishing beneath a ledge covered in purple sponges',
  },
  {
    id: 'pizza-kitchen',
    text: 'the kitchen grew louder after seven as cooks stretched dough and scattered basil and slid bubbling pizzas out of the roaring brick oven',
  },
  {
    id: 'rally-driver',
    text: 'the rally driver memorized each bend of the gravel road and trusted her navigator to call out hidden jumps through the swirling dust',
  },
  {
    id: 'museum-guard',
    text: 'after closing time the museum guard strolled past marble statues and ancient maps and wondered which explorer had drawn them first',
  },
  {
    id: 'thunderstorm',
    text: 'dark clouds gathered over the valley and a sudden crack of thunder sent the startled horses galloping toward the safety of the barn',
  },
  {
    id: 'jazz-club',
    text: 'a trumpet solo drifted out of the basement club and persuaded several strangers to abandon their umbrellas and dance on the wet pavement',
  },
  {
    id: 'robot-lab',
    text: 'the engineers built a clumsy little robot that could sort buttons by color but refused to climb any staircase without falling over',
  },
  {
    id: 'mountain-rescue',
    text: 'the rescue team hiked through waist deep snow for nine hours and found both climbers sheltering inside a cave with one candle left',
  },
  {
    id: 'paper-boats',
    text: 'the children folded old newspapers into boats and raced them along the flooded gutter until the fastest one disappeared down a drain',
  },
  {
    id: 'typewriter',
    text: 'her grandfather still wrote letters on a noisy typewriter because he believed that slow words were usually more honest than quick ones',
  },
  {
    id: 'volcano',
    text: 'scientists camped near the rim of the volcano to measure tiny earthquakes and collect samples of gas that smelled like rotten eggs',
  },
  {
    id: 'bicycle-courier',
    text: 'the bicycle courier weaved between buses and taxis with a fragile parcel strapped to his back and only four minutes left to deliver it',
  },
  {
    id: 'hidden-garden',
    text: 'behind the crumbling wall they discovered a hidden garden where wild roses had wrapped themselves around a forgotten stone fountain',
  },
  {
    id: 'detective',
    text: 'the detective noticed that every window was locked from the inside and that someone had carefully wound the clock after midnight',
  },
  {
    id: 'wheat-harvest',
    text: 'harvest machines rolled through the wheat from dawn until dusk and left behind neat golden rows that stretched to the edge of the sky',
  },
  {
    id: 'penguin-colony',
    text: 'thousands of penguins huddled together against the bitter wind and took turns standing on the outside where the cold was most severe',
  },
  {
    id: 'baker-dawn',
    text: 'long before the city woke the baker kneaded warm dough and filled the empty street with the comforting smell of cinnamon and butter',
  },
  {
    id: 'submarine',
    text: 'the submarine sank past the last trace of daylight and its headlamps revealed transparent creatures that no camera had ever recorded',
  },
  {
    id: 'piano-lesson',
    text: 'the nervous student stumbled through the opening bars but found her rhythm by the second page and finished with a confident flourish',
  },
  {
    id: 'kite-festival',
    text: 'hundreds of kites shaped like dragons and whales filled the sky above the harbor while judges squinted upward and scribbled their scores',
  },
  {
    id: 'old-map',
    text: 'the faded map showed a village that no longer existed and a dotted line that wandered across the marsh toward an unnamed island',
  },
  {
    id: 'wolf-tracks',
    text: 'fresh tracks in the snow told us that a pair of wolves had circled the camp overnight and then continued north along the frozen creek',
  },
  {
    id: 'glass-blower',
    text: 'the glass blower twirled a glowing orange bubble at the end of his pipe and gently coaxed it into the shape of a slender vase',
  },
  {
    id: 'subway-musician',
    text: 'a cellist played beneath the city beside platform nine and for a moment even the busiest commuters forgot to check the time',
  },
  {
    id: 'election-night',
    text: 'volunteers counted ballots around a long folding table and drank bitter coffee until the final result was announced at sunrise',
  },
  {
    id: 'balloon-flight',
    text: 'the balloon lifted silently above the vineyards and its passengers waved to a farmer who looked no bigger than a grain of rice',
  },
];

function shuffle(items, random) {
  const shuffled = [...items];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

// Dealing from a shuffled deck uses every passage once before any comes back.
export function createPassagePicker(choices = passages, random = Math.random) {
  let deck = [];
  let last;
  return function pick() {
    if (deck.length === 0) {
      deck = shuffle(choices, random);
      // A fresh deck must not open with the passage that was just played.
      if (deck.length > 1 && deck.at(-1) === last) deck.reverse();
    }
    last = deck.pop();
    return last;
  };
}
