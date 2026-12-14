/* Shardwild v32 music (procedural WebAudio, no audio files).
 * SW_MUSIC_V32[id] = {step, drone, wave, gain, notes, fifth}
 *   step  seconds per note
 *   drone Hz of the held pad
 *   wave  oscillator type for the lead
 *   gain  peak of the lead (the game scales boss phases on top)
 *   notes lead frequencies
 *   fifth play a quiet fifth on even steps
 * Another composer can replace a theme by editing this object.
 * The game crossfades when the id changes and raises boss gain, bass, and pace by phase.
 */
const SW_MUSIC_V32={
  haven:{step:0.64,drone:131,wave:'sine',gain:0.055,fifth:true,notes:[262,330,392,330,294,349,440,330,262,294,392,349]},
  coast:{step:0.56,drone:165,wave:'triangle',gain:0.05,fifth:true,notes:[392,440,494,440,349,392,330,294,330,392,440,349]},
  middle:{step:0.46,drone:110,wave:'triangle',gain:0.048,fifth:true,notes:[220,262,294,262,247,220,196,220,247,294,330,262]},
  highlands:{step:0.34,drone:196,wave:'square',gain:0.032,fifth:true,notes:[523,587,659,587,494,523,440,392,440,523,587,494]},
  dungeon:{step:0.42,drone:82,wave:'triangle',gain:0.046,fifth:false,notes:[196,185,220,165,196,147,175,165,220,196,185,147]},
  boss:{step:0.30,drone:55,wave:'sawtooth',gain:0.04,fifth:false,notes:[156,185,147,175,139,165,131,156,147,185,139,123]}
};
if(typeof module!=='undefined')module.exports={SW_MUSIC_V32};
