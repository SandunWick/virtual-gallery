// All photograph positions derive from a constant 4.5m rhythm down the walkway.
export const galleryLayout = {
  imageSpacing: 4.5,
  firstPhotoZ: -7,
  beforeCount: 8,
  afterCount: 4,
  frontZ: 7,
  width: 8,
  height: 5,
};
galleryLayout.centralWallZ = galleryLayout.firstPhotoZ - (galleryLayout.beforeCount - 1) * galleryLayout.imageSpacing - 6;
galleryLayout.passageDoorZ = galleryLayout.centralWallZ - 4;
galleryLayout.secondFirstPhotoZ = galleryLayout.passageDoorZ - 5;
galleryLayout.endWallZ = galleryLayout.secondFirstPhotoZ - (galleryLayout.afterCount - 1) * galleryLayout.imageSpacing - 8.5;
galleryLayout.length = galleryLayout.frontZ - galleryLayout.endWallZ + 2;
galleryLayout.centerZ = (galleryLayout.frontZ + galleryLayout.endWallZ - 2) / 2;

// Replace these local files with your own photographs.
const firstCollection = [
  ['photo-01', 'Where it all began', 'Some places become a part of us.', 1],
  ['photo-02', 'A little escape', 'Anywhere, as long as it is with you.', 9],
  ['photo-03', 'The golden hours', 'The ordinary days. The extraordinary feeling.', 3],
  ['photo-04', 'Our kind of beautiful', 'A moment I would live a thousand times.', 4],
  ['photo-08', 'The scenic route', 'Every road feels like home with you.', 8],
  ['photo-09', 'Quiet little moments', 'Even the silence feels special.', 2],
  ['photo-10', 'Chasing the light', 'You make everything a little warmer.', 10],
  ['photo-11', 'Closer to you', 'My favourite place is by your side.', 5],
];
const secondCollection = [
  ['photo-06', 'A world of our own', 'There is so much more ahead of us.', 6],
  ['photo-07', 'To all our tomorrows', 'The best part of the story is still unwritten.', 7],
  ['photo-12', 'One more adventure', 'A thousand places. One favourite person.', 12],
  ['photo-13', 'Always, and then some', 'Here is to every beautiful day ahead.', 13],
];
function arrangeCollection(collection, firstZ, section) {
  return collection.map(([id, title, description, photo], index) => ({
    id, type: 'photo', title, description, section, displayNumber: (section === 'after' ? galleryLayout.beforeCount : 0) + index + 1,
    image: `/memories/photos/${photo}.jpeg`,
    position: [index % 2 === 0 ? -3.83 : 3.83, 2.2, firstZ - index * galleryLayout.imageSpacing],
    rotation: [0, index % 2 === 0 ? Math.PI / 2 : -Math.PI / 2, 0],
    activationDistance: 5,
  }));
}
export const memories = [
  ...arrangeCollection(firstCollection, galleryLayout.firstPhotoZ, 'before'),
  { id: 'centerpiece', type: 'photo', title: 'My favourite view is you', description: 'And I would choose you, in every lifetime.', image: '/memories/photos/11.jpeg', position: [0, 2.25, galleryLayout.centralWallZ + .23], rotation: [0, 0, 0], activationDistance: 6, centerpiece: true },
  { id: 'centerpiece-back', type: 'photo', title: 'The story continues', description: 'With you, every chapter is my favourite.', image: '/memories/photos/14.jpeg', position: [0, 2.25, galleryLayout.centralWallZ - .23], rotation: [0, Math.PI, 0], activationDistance: 6, centerpiece: true },
  ...arrangeCollection(secondCollection, galleryLayout.secondFirstPhotoZ, 'after'),
];
export const videoMemory = { id: 'birthday-film', title: 'For you. Always.', description: 'Happy birthday, my love.', video: '/memories/videos/birthday.mp4', position: [0, 2.5, galleryLayout.endWallZ + .25], activationDistance: 8, deactivationDistance: 10 };
