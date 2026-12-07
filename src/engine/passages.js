export const passages = [
  'the morning train passed the old mill and followed the river into town. from the window i could see the pale lights of houses among the trees.',
  'we took the narrow path past the garden and down to the beach. the tide had gone out and left little pools of clear water between the rocks.',
  'a small bookshop stood on the corner beside the bakery. on quiet afternoons the owner carried a chair outside and read in the shade until the streetlights came on.',
  'rain began just as we reached the cabin. we left our boots by the door and listened to the steady sound of water falling from the roof.',
  'the first apples were ready by the end of august. we filled a basket for the neighbors and saved the smallest ones for a pie that evening.',
];

export function getRandomPassage(previousPassage) {
  // A reset should give the player a different passage to type.
  const choices = passages.filter((passage) => passage !== previousPassage);
  return choices[Math.floor(Math.random() * choices.length)];
}
