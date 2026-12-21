const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { playerView, clock, title } = require('../helpers/playerView');
const { MessageFlags } = require('discord.js');
const { EventEmitter } = require('node:events');
const { execFileSync } = require('node:child_process');
const configPath = require.resolve('../config');
require.cache[configPath] = { loaded:true, exports: {
    MUSIC: { DEFAULT_PLATFORM:'ytsearch', AUTOCOMPLETE_LIMIT:5 }, SPOTIFY:{}, GENIUS:{}, PREFIX:',', PREFIX_COMMANDS:{}
}};
const commands = new Map();
test('Parse every JavaScript source', () => {
    const files = execFileSync('git',['ls-files','--cached','--others','--exclude-standard','*.js'], {encoding:'utf8'}).trim().split('\n');
    for (const file of files) new vm.Script(fs.readFileSync(file,'utf8'), {filename:file});
    assert.ok(files.length > 120);
});
test('Serialize Discord definitions and reject duplicate names', () => {
    for (const file of fs.readdirSync('commands').filter(x=>x.endsWith('.js'))) {
        const c = require('../commands/'+file);
        const data = c.data.toJSON();
        assert.equal(typeof c.execute,'function');
        assert.ok(!commands.has(data.name));
        commands.set(data.name,c);
    }
    assert.equal(commands.size,66);
});
test('Every registered command appears in help', () => {
    const guide = commands.get('help').guide;
    const pages = ['Playback','Queue','Library','Sound','Server'].map(key=>JSON.stringify(guide({commands},key)));
    for (const name of commands.keys()) assert.ok(pages.some(page=>page.includes('/'+name+'**')),name);
});
const info = {title:'Music [live] @everyone',author:'A',uri:'https://example.com/a(b)',length:3600000,artworkUrl:'https://example.com/art.jpg'};
test('Track labels and time formatting', () => {
    assert.equal(clock(3699000),'1:01:39');
    assert.ok(!title(info).includes('@everyone'));
    assert.ok(title(info).includes('%28b%29'));
    assert.ok(!title({...info,uri:'javascript:bad'}).includes('javascript:'));
});
test('Muted, paused, live and missing artwork states', () => {
    const player={currentTrack:{info},queue:[],volume:0,isPaused:true,position:5000000};
    const card = JSON.stringify(playerView(player));
    for (const value of ['PAUSED','0% volume','1:00:00','Cover art']) assert.ok(card.includes(value));
    assert.match(JSON.stringify(playerView(player,{info:{isStream:true}})), /LIVE/);
});
test('Queue changes keep one message and invalidate stale selections', async () => {
    const collector = new EventEmitter();
    const player = {voiceChannel:'vc',queue:[{info}], currentTrack:{info}};
    const member={voice:{channelId:'vc'},permissions:{has:()=>true}};
    const source = { member, guild:{id:'test'}, user:{id:'one'},client:{poru:{players:new Map([['test',player]])}},
        reply:async payload=>{
            assert.equal(payload.flags,MessageFlags.IsComponentsV2);
            assert.match(JSON.stringify(payload),/1 upcoming/);
            return {resource:{message:{createMessageComponentCollector:()=>collector}}};
        }
    };
    await commands.get('queue').execute(source);
    player.queue.length=0;
    const collect=collector.listeners('collect')[0];
    await collect({...source,customId:'jump',values:['0'],reply:payload=>assert.match(payload.content,/left the queue/)});
    await collect({...source,customId:'Clear',user:{id:'two'},reply:payload=>assert.match(payload.content,/own controls/)});
});
test('Autocomplete limits results and preserves long pasted URLs', async () => {
    let output;
    const lookup = query => commands.get('play').autocomplete({options:{getFocused:()=>query},
        client:{poru:{resolve:async()=>({tracks:Array(20).fill({info})})}},respond:choices=>{output=choices;}});
    await lookup('a song');
    assert.equal(output.length,5);
    await lookup('https://example.com/'+'a'.repeat(110));
    assert.deepEqual(output,[]);
});
test('Check prefix and event modules', () => {
    for (const dir of ['events','prefixCommands']) for (const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js')))
        assert.equal(typeof require('../'+dir+'/'+file).execute,'function');
});
