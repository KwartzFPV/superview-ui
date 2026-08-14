const fs = require('fs');
const path = require('path');

const indexPath = path.join(__dirname, 'renderer', 'index.html');
const cssPath = path.join(__dirname, 'renderer', 'styles.css');
const jsPath = path.join(__dirname, 'renderer', 'renderer.js');

let htmlContent = fs.readFileSync(indexPath, 'utf-8');

// Extract CSS
const styleMatch = htmlContent.match(/<style>([\s\S]*?)<\/style>/);
if (styleMatch) {
  fs.writeFileSync(cssPath, styleMatch[1].trim(), 'utf-8');
  htmlContent = htmlContent.replace(/<style>[\s\S]*?<\/style>/, '<link rel="stylesheet" href="styles.css">');
}

// Extract JS
const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
if (scriptMatch) {
  fs.writeFileSync(jsPath, scriptMatch[1].trim(), 'utf-8');
  htmlContent = htmlContent.replace(/<script>[\s\S]*?<\/script>/, '<script src="renderer.js"></script>');
}

fs.writeFileSync(indexPath, htmlContent, 'utf-8');
console.log('Refactoring complete!');
