// 研究スクリプト用のつなぎ。js/engine.js と js/variants.js を読み、版を1つ選んで createEngine する。
// 既定はひし形版。環境変数 VARIANT=senaka で背中合わせ版。
const path = require('path');
const { createEngine } = require(path.join(__dirname, '..', 'js', 'engine.js'));
const variants = require(path.join(__dirname, '..', 'js', 'variants.js'));
const id = process.env.VARIANT || 'hishigata';
if (!variants[id]) throw new Error('unknown VARIANT: ' + id);
module.exports = createEngine(variants[id]);
