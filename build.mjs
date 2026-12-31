// Run "node build.mjs" to create a single offline page that can be sent as a file.
import { readFileSync, writeFileSync } from 'node:fs';
const read = file => readFileSync('src/' + file, 'utf8');
const embed = (path, mime) => 'data:' + mime + ';base64,' + readFileSync(path).toString('base64');
const photos = ['hearts','sun','blue','blush','pose'].map(name => embed('assets/photos/' + name + '.jpg', 'image/jpeg'));
const styles = read('style.css').replace(/assets\/fonts\/[\w-]+\.woff2/g, path => embed(path, 'font/woff2'));
const scripts = ['languages.js','geometry.js','shaders.js','rose.js','player.js'].map(read).join('\n');
const licenses = ['dm-sans','cormorant-garamond','jetbrains-mono']
  .map(name=>readFileSync('assets/fonts/'+name+'-LICENSE.txt','utf8')).join('\n');
const html = read('template.html')
  .replace('/*STYLE*/', () => styles)
  .replace('assets/recording.m4a', () => embed('assets/recording.m4a', 'audio/mp4'))
  .replace('/*PHOTOS*/', () => JSON.stringify(photos))
  .replace('/*SCRIPT*/', () => scripts)
  .replace('assets/fallback.mp4', () => embed('assets/fallback.mp4','video/mp4'))
  .replace('</body>', () => '<script type="text/plain" id="font-licenses">'+licenses+'</script>\n</body>');
writeFileSync('index.html',html);
