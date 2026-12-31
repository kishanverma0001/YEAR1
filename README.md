# Flower for Her

A WebGL rose that blooms around five portraits, with love notes in 60 languages.

## Build locally

The source uses local media. Place your five JPEGs in `assets/photos/` with the names `hearts.jpg`, `sun.jpg`, `blue.jpg`, `blush.jpg` and `pose.jpg`. Add your soundtrack at `assets/recording.m4a` and a video for browsers without WebGL at `assets/fallback.mp4`. Adjust the portrait crops in `src/rose.js` to fit your pictures.

Run `node build.mjs` and open `index.html` in your browser. The generated file contains the media and works offline.
