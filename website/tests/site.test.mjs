import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, stat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {build,pagePaths,defaultOutput,validateRecordedRelease} from '../build.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url));
await build();

// Only inert JSON-LD and the two appearance controls may cross the static-content boundary.
function withoutStructuredData(html) {
  const controls = "<!-- openat-reading:tools -->\n<div class=\"openat-reading-tools\" role=\"group\" aria-label=\"Page appearance\">\n  <label><input type=\"checkbox\" id=\"openat-dark\" autocomplete=\"off\"> Dark mode</label>\n  <label><input type=\"checkbox\" id=\"openat-reading\" autocomplete=\"off\"> Reading mode</label>\n</div>\n<!-- /openat-reading:tools -->";
  assert.equal(html.split(controls).length - 1, 1);
  assert.ok(html.includes('/assets/openat-static.css?v=00c5431f10f8'));
  assert.doesNotMatch(html, /(?:src|href)="[^"\n]*openat-reading\.(?:js|css)/);
  return html.replace(controls, '').replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (_, value) => { JSON.parse(value); return ''; });
}


test('project record preserves its dated release and source license',async()=>{
  const record=JSON.parse(await readFile(join(defaultOutput,'opp.json'),'utf8'));
  const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
  const changelog=await readFile(join(root,'CHANGELOG.md'),'utf8');
  assert.equal(record.opp_version,'0.3');assert.equal(record.type,'opp/project');
  assert.equal(record.id,'urn:opp:project:nextera-one:tps');
  assert.equal(record.owner,'https://github.com/nextera-one');
  assert.equal(await readFile(join(defaultOutput,'opp.json'),'utf8'),await readFile(join(root,'website/opp.json'),'utf8'));
  assert.ok(changelog.includes(`## [${record.version.slice(1)}] — ${record.released}`));
  assert.equal(record.payload.license,pkg.license);assert.equal(record.payload.license_scope,'software');
  assert.equal(record.payload.links.home,'https://tps.openat.nextera.one/');
  assert.equal(record.payload.release_status,undefined,'do not infer maturity from a version number');
  assert.ok(['planned','published'].includes(record.payload.deployment_status));
});

test('pages identify the same OPP record and work without JavaScript',async()=>{
  for(const path of pagePaths){
    const html=await readFile(join(defaultOutput,path,'index.html'),'utf8');
    assert.equal(html.includes('<div class="openat-js-note" data-openat-js-notice role="note"><span aria-hidden="true">⚠️</span><span>This page contains JavaScript.</span></div>'),path==='/playground/');
    assert.ok(/<body\b[^>]*>/.test(html));
    if(path==='/playground/')assert.ok(html.slice(html.indexOf('>',html.indexOf('<body'))+1).startsWith('<div class="openat-js-note" data-openat-js-notice role="note"><span aria-hidden="true">⚠️</span><span>This page contains JavaScript.</span></div>'));
    assert.match(html,/<html lang="en">/);assert.match(html,/<meta name="viewport"/);
    assert.match(html,/<link rel="https:\/\/opp.openat.nextera.one\/relations\/project\/" type="application\/json" href="\/opp.json">/);
    assert.ok(html.includes(`<link rel="canonical" href="https://tps.openat.nextera.one${path}">`));
    assert.match(html,/<a class="skip" href="#main">Skip to content<\/a>/);
    if(path!=='/playground/')assert.doesNotMatch(withoutStructuredData(html),/<script\b|\son[a-z]+\s*=|<iframe\b/i);
    else {assert.match(html,/<noscript>/);assert.doesNotMatch(withoutStructuredData(html),/<script[^>]+src="https?:/);}
    assert.ok(html.includes('<h1>'));assert.ok(html.includes('https://openat.nextera.one/'));
  }
});

test('all internal page links resolve to built files or static directories',async()=>{
  for(const path of pagePaths){
    const html=await readFile(join(defaultOutput,path,'index.html'),'utf8');
    for(const [,url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)"/g)){
      const file=join(defaultOutput,new URL(url,'https://tps.openat.nextera.one').pathname);
      const status=await stat(file).catch(()=>null);
      assert.ok(status,`Missing resource ${url} on ${path}`);
    }
  }
});

test('discovery lists only actual site pages with the canonical host',async()=>{
  const sitemap=await readFile(join(defaultOutput,'sitemap.xml'),'utf8');
  const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(x=>x[1]);
  assert.deepEqual(urls,pagePaths.map(path=>'https://tps.openat.nextera.one'+path));
  for(const url of urls)await stat(join(defaultOutput,new URL(url).pathname,'index.html'));
  assert.match(await readFile(join(defaultOutput,'robots.txt'),'utf8'),/Sitemap: https:\/\/tps.openat.nextera.one\/sitemap.xml/);
  assert.doesNotMatch(sitemap,/tps-standard.org/);
});

test('reference and history are generated from authoritative source documents',async()=>{
  const spec=await readFile(join(defaultOutput,'spec/index.html'),'utf8');
  const history=await readFile(join(defaultOutput,'history/index.html'),'utf8');
  assert.match(spec,/Indexed TPS Time/);assert.match(spec,/TPSUID7RB/);
  assert.match(history,/0\.8\.0/);assert.match(history,/2026-04-04/);
  assert.equal(await readFile(join(defaultOutput,'LICENSE'),'utf8'),await readFile(join(root,'LICENSE'),'utf8'));
});

test('site build rejects output paths outside the dedicated website directory',async()=>{
  await assert.rejects(build(join(root,'dist')),/Website output must be build\/website/);
});

// The legacy public SPA exposed these paths; static directory indexes retain them.
test('legacy public routes remain available as useful pages',async()=>{
  for(const path of ['/standard/','/examples/','/comparison/','/playground/','/tps-uid/']){
    const html=await readFile(join(defaultOutput,path,'index.html'),'utf8');
    assert.match(html,/<h1>/);assert.ok(html.length>2500);
  }
});

test('source candidates can advance without inventing or rewriting a published release',async()=>{
  const record=JSON.parse(await readFile(join(root,'website/opp.json'),'utf8'));
  const pkg=JSON.parse(await readFile(join(root,'package.json'),'utf8'));
  const changelog=await readFile(join(root,'CHANGELOG.md'),'utf8');
  const before=JSON.stringify(record);
  assert.equal(validateRecordedRelease(record,{...pkg,version:'99.0.0'},changelog),record.version.slice(1));
  assert.equal(JSON.stringify(record),before);
  assert.throws(()=>validateRecordedRelease({...record,version:'v99.0.0'},pkg,changelog),/recorded CHANGELOG/);
  assert.throws(()=>validateRecordedRelease({...record,released:'1900-01-01'},pkg,changelog),/recorded CHANGELOG/);
  const home=await readFile(join(defaultOutput,'index.html'),'utf8');
  assert.ok(home.includes(`Recorded SDK · ${record.version}`));
  assert.ok((await readFile(join(defaultOutput,'llms.txt'),'utf8')).includes(`Recorded SDK release: ${record.version}`));
});
