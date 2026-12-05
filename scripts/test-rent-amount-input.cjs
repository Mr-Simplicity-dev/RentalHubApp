const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const babel=require('@babel/core');
const load=()=>{const file=path.join(__dirname,'../src/utils/rentAmountInput.js');const source=fs.readFileSync(file,'utf8');assert.equal(source,fs.readFileSync(path.join(__dirname,'../../client/src/utils/rentAmountInput.js'),'utf8'));const module={exports:{}};vm.runInNewContext(babel.transformSync(source,{configFile:false,babelrc:false,plugins:['@babel/plugin-transform-modules-commonjs']}).code,{module,exports:module.exports});return module.exports;};
test('rent amounts format as users type and retain unformatted values for submission',()=>{const {normalizeRentInput,formatRentInput}=load();assert.equal(formatRentInput('1200000'),'1,200,000');assert.equal(normalizeRentInput('₦ 1,200,000.50'),'1200000.50');assert.equal(formatRentInput('1234.'),'1,234.');assert.equal(formatRentInput(''),'');assert.equal(normalizeRentInput('-100','50'),'50');assert.equal(normalizeRentInput('1x','50'),'50');});
