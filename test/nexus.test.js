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
    for (const value of ['Paused','0%','1:00:00','Cover art']) assert.ok(card.includes(value));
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

const { restore, readyNode, failureMessage } = require('../helpers/playback');
test('Wait for an actual Lavalink session before restoring a queue',async () => {
    const node = { isConnected:true };
    const poru = {nodes:new Map([['local',node]])};
    setTimeout(() => { node.sessionId='test'; },20);
    assert.equal((await readyNode(poru,500)).sessionId,'test');
    await assert.rejects(readyNode({nodes:new Map()},10),/session/);
});
test('Restore track order, mute, position, pause and loop even if one URL expired', async () => {
    const queue = [];
    const player = {
        queue:{get length(){return queue.length;},add:track=>queue.push(track)}, poru:{resolve:async({query})=>{
            if (query === 'missing') return {tracks:[]};
            return {tracks:[{info:{uri:query,isSeekable:true,length:20000}}]};
        }},
        setVolume(v){this.volume=v;}, setLoop(v){this.loop=v;}, pause(v){this.isPaused=v;},
        seekTo(v){this.position=v;}, play(){this.currentTrack=queue.shift();}
    };
    assert.ok(await restore(player, {currentTrack:{uri:'first',position:5500},
        queue:[{uri:'missing'},{uri:'last'}],volume:0,isPaused:true,loop:'QUEUE'}));
    assert.equal(player.currentTrack.info.uri,'first');
    assert.equal(queue[0].info.uri,'last');
    assert.equal(player.volume,0);
    assert.equal(player.position,5500);
    assert.equal(player.isPaused,true);
    assert.equal(player.loop,'QUEUE');
});
test('Track errors show a short actionable message without raw exceptions', () => {
    const notice=failureMessage({info:{sourceName:'youtube'}},{exception:{message:'login required trace data'}});
    assert.match(notice,/YouTube/);
    assert.doesNotMatch(notice,/trace data/);
});
test('All command modules reference existing local files and defined icons', () => {
    const path = require('node:path');
    const icons = require('../emojis.json');
    for(const dir of ['commands','prefixCommands','events','music','helpers','database','database/models']) {
        for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))) {
            const src=fs.readFileSync(path.join(dir,file),'utf8');
            for(const [,ref] of src.matchAll(/require\(['"](\.[^'"]+)['"]\)/g))
                assert.ok(require.resolve(path.resolve(dir,ref)));
            for(const [,key] of src.matchAll(/\bemojis\.(\w+)/g))
                if(key !== 'json')assert.ok(Object.hasOwn(icons,key),file+' '+key);
        }
    }
});

const {releaseSlug,verifiedRelease} = require('../helpers/labelAudio');
test('Only NCS results qualify for official label matching', () => {
    const info = {title:'Cartoon, Jéja - On & On (feat. Daniel Levi) | NCS', identifier:'K4DyBUG242c', sourceName:'youtube'};
    assert.equal(releaseSlug(info),'onandon');
    assert.equal(releaseSlug({...info, title:'Artist - Other recording'}),undefined);
    assert.equal(releaseSlug({...info, identifier:'../file.mp3'}),undefined);
});
test('Require exact YouTube ID and official audio host on label page', () => {
    const page = '<a href="https://www.youtube.com/watch?v=K4DyBUG242c"></a>' +
        '<script type="application/ld+json">'+JSON.stringify({'@graph':[{
            '@type':'MusicRecording', url:'https://ncs.io/onandon', name:'On & On',
            byArtist:[{name:'Cartoon'}],audio:{contentUrl:'https://audio.ncs.io/onandon/original-abc.mp3'}
        }]})+'</script>';
    const match = html => verifiedRelease(html,'onandon','K4DyBUG242c');
    assert.equal(match(page).title,'On & On');
    assert.equal(match(page.replace('K4DyBUG242c','other')),undefined);
    assert.equal(match(page.replace('audio.ncs.io','other.example')),undefined);
});
test('Metadata fallback accepts only exact single-video YouTube links', () => {
    const {videoId}=require('../helpers/labelAudio');
    assert.equal(videoId('https://youtu.be/K4DyBUG242c?t=20'),'K4DyBUG242c');
    assert.equal(videoId('https://www.youtube.com/watch?v=K4DyBUG242c'),'K4DyBUG242c');
    assert.equal(videoId('https://www.youtube.com/watch?v=K4DyBUG242c&list=playlist'),undefined);
    assert.equal(videoId('https://example.org/watch?v=K4DyBUG242c'),undefined);
});
test('Queue cards show compact confirmations and render without artwork', () => {
    const {trackAdded,playlistAdded}=require('../helpers/playerView');
    const track = {info:{title:'Example',author:'Artist',length:174000,uri:'https://example.org/song'}};
    const single = JSON.stringify(trackAdded(track,1,'listener'));
    for(const value of ['Track Added','#1','2:54','listener','Artist']) assert.ok(single.includes(value));
    assert.doesNotMatch(single,/Cover art|\p{Extended_Pictographic}/u);
    const list = playlistAdded(50,'Example Mix').toJSON();
    assert.equal(list.accent_color,0xbfffa7);
    assert.equal(list.components.length,1);
    assert.match(list.components[0].content,/Added \*\*50\*\* tracks from \*\*Example Mix\*\*/);
    const playing=JSON.stringify(playerView({currentTrack:track,queue:[track],volume:0,position:1000}));
    for (const value of ['Now Playing','5m 48s','1 song','0%','0:01']) assert.ok(playing.includes(value));
});
test('No decorative emoji or unavailable custom emoji in player responses', () => {
    const icons=JSON.stringify(require('../emojis.json'));
    assert.doesNotMatch(icons,/\p{Extended_Pictographic}|<a?:\w+:\d+>/u);
    for(const dir of ['commands','prefixCommands','music']) {
        for(const file of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))) {
            const source = fs.readFileSync(dir+'/'+file,'utf8');
            assert.doesNotMatch(source,/<a?:\w+:\d+>|[🎵💜🎧✅❌]/u,file);
        }
    }
});
