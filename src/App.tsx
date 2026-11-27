import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  Pause,
  RotateCcw,
  Settings as SettingsIcon,
  Swords,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FighterPreview } from './components/FighterPreview';
import {
  ARCADE_LADDER,
  CHARACTERS,
  PLAYABLE_FIGHTERS,
  STAGES,
} from './game/constants';
import { GameEngine } from './game/engine';
import { getCharacterMoveList } from './game/moves';
import type {
  Difficulty,
  FighterId,
  GameMode,
  GameScreen,
  MatchResult,
  Settings,
  StageId,
} from './game/types';
import {
  safeHasSeenTutorial,
  safeLoadRecords,
  safeLoadSettings,
  safeMarkTutorialSeen,
  safeSaveSettings,
} from './game/utils';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [mode, setMode] = useState<GameMode>('arcade');
  const [difficulty, setDifficulty] = useState<Difficulty>('normal');
  const [stageId, setStageId] = useState<StageId>('temple');
  const [p1Id, setP1Id] = useState<FighterId>('ash_viper');
  const [p2Id, setP2Id] = useState<FighterId>('frost_reaper');
  const [settings, setSettings] = useState<Settings>(() => safeLoadSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [showMoveList, setShowMoveList] = useState(false);
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [arcadeStage, setArcadeStage] = useState(0);
  const [isPortrait, setIsPortrait] = useState(
    () => typeof window !== 'undefined' && window.innerHeight > window.innerWidth
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => !safeHasSeenTutorial());
  const [records, setRecords] = useState(() => safeLoadRecords());

  // Sync body dataset state for testing and accessibility
  useEffect(() => {
    const mapped =
      screen === 'menu'
        ? 'title'
        : screen === 'select'
        ? 'select'
        : screen === 'fight'
        ? 'playing'
        : screen === 'pause'
        ? 'paused'
        : 'gameover';
    document.body.dataset.state = mapped;
  }, [screen]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      safeSaveSettings(next);
      engineRef.current?.applySettings(next);
      return next;
    });
  }, []);

  // Mount isolated GameEngine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const engine = new GameEngine(canvas, settings, {
      onScreenChange: (nextScreen) => {
        setScreen(nextScreen);
        if (nextScreen === 'result') {
          setRecords(safeLoadRecords());
        }
      },
      onMatchResult: (res) => {
        setMatchResult(res);
      },
      onArcadeProgress: (idx) => {
        setArcadeStage(idx);
      },
    });

    engineRef.current = engine;
    engine.start();

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startMatch({
        mode: 'arcade',
        p1Id: 'ash_viper',
        p2Id: 'frost_reaper',
        difficulty: 'normal',
        stageId: 'temple',
        arcadeIndex: 0,
      });
    }

    const onResize = () => {
      engine.resizeCanvas();
      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);
      if (portrait && engine.screen === 'fight') {
        engine.setScreen('pause');
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden && engine.screen === 'fight') {
        engine.input.clearAll();
        engine.setScreen('pause');
      }
    };

    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      engine.resizeCanvas();
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    document.addEventListener('visibilitychange', onVisibilityChange);
    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('contextmenu', onContextMenu);

    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('contextmenu', onContextMenu);
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard shortcuts (Enter/Space on Title, P/Escape for Pause, M for Mute, H for Debug Hitboxes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const eng = engineRef.current;
      if (!eng) return;

      if (e.code === 'KeyM') {
        updateSettings({ muted: !settings.muted });
        return;
      }

      if (e.code === 'KeyH' && eng.screen === 'fight') {
        eng.toggleDebugHitboxes();
        return;
      }

      if ((e.code === 'Escape' || e.code === 'KeyP') && (eng.screen === 'fight' || eng.screen === 'pause')) {
        e.preventDefault();
        if (eng.screen === 'fight') {
          eng.input.clearAll();
          eng.setScreen('pause');
        } else {
          setShowMoveList(false);
          eng.setScreen('fight');
        }
        return;
      }

      if (eng.screen === 'menu' && !showSettings && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        eng.audio.unlock();
        eng.audio.playMenuClick();
        setMode('arcade');
        eng.setScreen('select');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settings.muted, showSettings, updateSettings]);

  const handleOpenMode = (selectedMode: GameMode) => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.audio.unlock();
    eng.audio.playMenuClick();
    eng.audio.startMusic('idle');
    setMode(selectedMode);
    setShowSettings(false);
    eng.setScreen('select');
  };

  const handleLaunchFight = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.audio.unlock();
    eng.audio.playMenuClick();
    eng.audio.startMusic('fight');
    setMatchResult(null);
    eng.startMatch({
      mode,
      p1Id,
      p2Id: mode === 'arcade' ? 'frost_reaper' : p2Id,
      difficulty,
      stageId,
      arcadeIndex: 0,
    });
    canvasRef.current?.focus();
  };

  const handleNextArcadeMatch = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const nextIdx = arcadeStage + 1;
    eng.audio.playMenuClick();
    setMatchResult(null);
    eng.startMatch({
      mode: 'arcade',
      p1Id,
      p2Id: 'dark_overlord',
      difficulty,
      stageId,
      arcadeIndex: nextIdx,
    });
  };

  const handleRematch = () => {
    const eng = engineRef.current;
    if (!eng) return;
    eng.audio.playMenuClick();
    setMatchResult(null);
    eng.startMatch({
      mode,
      p1Id,
      p2Id,
      difficulty,
      stageId,
      arcadeIndex: arcadeStage,
    });
  };

  const handleToggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Fullscreen unavailable in embedded preview
    }
  };

  const dismissTutorial = () => {
    setShowTutorial(false);
    safeMarkTutorialSeen();
  };

  const p1Char = CHARACTERS[p1Id];
  const p2Char = CHARACTERS[p2Id];

  return (
    <div
      ref={mountRef}
      className="relative w-full h-full flex items-center justify-center bg-[#060507] overflow-hidden select-none"
    >
      {/* Isolated Full-Screen 16:9 Letterboxed Canvas */}
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        tabIndex={0}
        className="block bg-black shadow-2xl outline-none"
      />

      {/* Top-Right Compact Utility Bar during Fight */}
      {(screen === 'fight' || screen === 'menu' || screen === 'select') && (
        <div className="fixed top-3 right-3 z-20 flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              engineRef.current?.audio.unlock();
              updateSettings({ muted: !settings.muted });
            }}
            className="w-10 h-10 flex items-center justify-center rounded bg-black/70 border border-amber-700/60 text-amber-100 hover:border-amber-400 transition-colors"
          >
            {settings.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleFullscreen();
            }}
            className="w-10 h-10 flex items-center justify-center rounded bg-black/70 border border-amber-700/60 text-amber-100 hover:border-amber-400 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
          </button>

          {screen === 'fight' && (
            <button
              type="button"
              tabIndex={-1}
              aria-label="Pause match"
              onClick={(e) => {
                e.currentTarget.blur();
                engineRef.current?.input.clearAll();
                engineRef.current?.setScreen('pause');
              }}
              className="w-10 h-10 flex items-center justify-center rounded bg-black/70 border border-amber-700/60 text-amber-100 hover:border-amber-400 transition-colors"
            >
              <Pause className="w-5 h-5" />
            </button>
          )}
        </div>
      )}

      {/* First-Time Tutorial Hint */}
      {screen === 'fight' && showTutorial && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-20 pointer-events-auto bg-black/85 border border-amber-600/70 px-5 py-2.5 rounded flex items-center gap-4 text-xs sm:text-sm text-amber-100 shadow-xl">
          <span>
            Move: <strong className="text-amber-400">WASD / Arrows</strong> · Attacks:{' '}
            <strong className="text-amber-400">U I J K</strong> · Block:{' '}
            <strong className="text-amber-400">L</strong> · Special:{' '}
            <strong className="text-amber-400">O</strong> · Chain 3 hits for combos!
          </span>
          <button
            type="button"
            onClick={dismissTutorial}
            className="px-2.5 py-1 bg-amber-600 text-black font-bold rounded text-xs whitespace-nowrap"
          >
            Got it
          </button>
        </div>
      )}

      {/* TITLE SCREEN */}
      {screen === 'menu' && !showSettings && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-6 sm:p-8 pointer-events-none">
          <div className="flex-1 flex flex-col items-center justify-start pt-6 sm:pt-10 text-center">
            {/* Custom Inline SVG Title Lockup */}
            <svg
              viewBox="0 0 760 175"
              className="w-full max-w-2xl drop-shadow-[0_10px_28px_rgba(0,0,0,0.95)]"
              role="img"
              aria-label="Shadow Realm Tournament"
            >
              <defs>
                <linearGradient id="crestGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="50%" stopColor="#dc2626" />
                  <stop offset="100%" stopColor="#7f1d1d" />
                </linearGradient>
              </defs>
              <path
                d="M380 10 L414 42 L380 142 L346 42 Z"
                fill="none"
                stroke="#d97706"
                strokeWidth="3"
                opacity="0.7"
              />
              <text
                x="380"
                y="76"
                textAnchor="middle"
                fill="url(#crestGrad)"
                stroke="#09090b"
                strokeWidth="7"
                paintOrder="stroke fill"
                fontFamily="Impact, Arial Black, sans-serif"
                fontSize="66"
                letterSpacing="4"
              >
                SHADOW REALM
              </text>
              <text
                x="380"
                y="128"
                textAnchor="middle"
                fill="#f8fafc"
                stroke="#09090b"
                strokeWidth="5"
                paintOrder="stroke fill"
                fontFamily="Impact, Arial Black, sans-serif"
                fontSize="38"
                letterSpacing="10"
              >
                TOURNAMENT
              </text>
            </svg>

            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 pointer-events-auto">
              <button
                type="button"
                data-start="true"
                onClick={() => handleOpenMode('arcade')}
                className="px-8 py-3 bg-red-700 hover:bg-red-600 text-white font-display text-xl rounded border-2 border-amber-500 shadow-lg transition-transform active:scale-95 whitespace-nowrap"
              >
                Arcade Ladder
              </button>
              <button
                type="button"
                onClick={() => handleOpenMode('versus')}
                className="px-6 py-3 bg-stone-900/90 hover:bg-stone-800 text-amber-100 font-display text-lg rounded border border-amber-700/70 transition-transform active:scale-95 whitespace-nowrap"
              >
                Versus 2P
              </button>
              <button
                type="button"
                onClick={() => handleOpenMode('training')}
                className="px-6 py-3 bg-stone-900/90 hover:bg-stone-800 text-amber-100 font-display text-lg rounded border border-amber-700/70 transition-transform active:scale-95 whitespace-nowrap"
              >
                Training
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.audio.unlock();
                  engineRef.current?.audio.playMenuClick();
                  setShowSettings(true);
                }}
                className="px-5 py-3 bg-stone-900/90 hover:bg-stone-800 text-stone-200 font-display text-lg rounded border border-stone-700 flex items-center gap-2 transition-transform active:scale-95 whitespace-nowrap"
              >
                <SettingsIcon className="w-5 h-5" />
                Settings
              </button>
            </div>

            {records.arcadeWins > 0 && (
              <div className="mt-3 text-xs text-amber-200/80 tabular-nums">
                Arcade Clears: {records.arcadeWins} · Best Combo: {records.highestCombo} Hits · Flawless: {records.flawlessRounds}
              </div>
            )}
          </div>

          <div className="text-center text-xs sm:text-sm text-stone-300/90 tracking-wide">
            WASD / Arrows Move · U I J K Attack · L Block · O Special · P Pause
          </div>
        </div>
      )}

      {/* CHARACTER SELECT */}
      {screen === 'select' && !showSettings && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-6 bg-black/75 overflow-y-auto">
          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => {
                engineRef.current?.audio.playMenuClick();
                engineRef.current?.setScreen('menu');
              }}
              className="px-4 py-2 bg-stone-900 border border-stone-700 hover:border-amber-500 rounded text-sm font-semibold"
            >
              Back
            </button>
            <h1 className="font-display text-2xl sm:text-3xl text-amber-400 tracking-wider uppercase">
              {mode === 'arcade'
                ? 'Arcade Fighter Select'
                : mode === 'versus'
                ? '2-Player Versus Select'
                : 'Training Arena Select'}
            </h1>
            <div className="w-16" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 my-auto max-w-6xl w-full mx-auto items-center">
            {/* Player 1 Preview & Stats */}
            <div className="bg-stone-950/90 border border-red-800/70 rounded p-4">
              <div className="text-xs text-red-400 font-semibold uppercase">Player 1</div>
              <div className="font-display text-2xl text-white">{p1Char.name}</div>
              <div className="text-xs text-stone-400 mb-2">
                {p1Char.title} · {p1Char.element} · HP {p1Char.maxHealth}
              </div>
              <FighterPreview fighterId={p1Id} facing={1} />
              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2 text-xs">
                <StatRow label="Speed" value={p1Char.stats.speed} color="bg-amber-500" />
                <StatRow label="Power" value={p1Char.stats.power} color="bg-red-600" />
                <StatRow label="Defense" value={p1Char.stats.defense} color="bg-sky-500" />
                <StatRow label="Special" value={p1Char.stats.special} color="bg-purple-500" />
              </div>
              <div className="mt-2.5 text-xs text-stone-300">
                Specials: <span className="text-amber-300">{p1Char.specialNames.special1}</span> /{' '}
                <span className="text-amber-300">{p1Char.specialNames.special2}</span>
              </div>
            </div>

            {/* Center Roster, Difficulty & Stage Selection */}
            <div className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-2.5">
                {PLAYABLE_FIGHTERS.map((fid) => {
                  const c = CHARACTERS[fid];
                  const isP1 = p1Id === fid;
                  const isP2 = mode !== 'arcade' && p2Id === fid;
                  return (
                    <div
                      key={fid}
                      className={`rounded border p-2.5 bg-stone-900/95 transition-colors ${
                        isP1
                          ? 'border-red-500 ring-1 ring-red-500/60'
                          : isP2
                          ? 'border-sky-500 ring-1 ring-sky-500/60'
                          : 'border-stone-700'
                      }`}
                    >
                      <div className="font-display text-base text-white">{c.name}</div>
                      <div className="text-[11px] text-stone-400 mb-2">
                        {c.element} · HP {c.maxHealth}
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            engineRef.current?.audio.playMenuClick();
                            setP1Id(fid);
                          }}
                          className={`flex-1 py-1.5 text-xs font-bold rounded ${
                            isP1 ? 'bg-red-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                          }`}
                        >
                          P1
                        </button>
                        {mode !== 'arcade' && (
                          <button
                            type="button"
                            onClick={() => {
                              engineRef.current?.audio.playMenuClick();
                              setP2Id(fid);
                            }}
                            className={`flex-1 py-1.5 text-xs font-bold rounded ${
                              isP2 ? 'bg-sky-600 text-white' : 'bg-stone-800 hover:bg-stone-700 text-stone-200'
                            }`}
                          >
                            P2
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {mode === 'arcade' && (
                <div className="bg-stone-950/90 border border-stone-800 rounded p-2.5">
                  <div className="text-xs text-stone-400 mb-1.5">AI Difficulty</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          engineRef.current?.audio.playMenuClick();
                          setDifficulty(d);
                        }}
                        className={`py-1.5 text-xs font-bold capitalize rounded ${
                          difficulty === d
                            ? 'bg-amber-600 text-black'
                            : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {mode !== 'arcade' && (
                <div className="bg-stone-950/90 border border-stone-800 rounded p-2.5">
                  <div className="text-xs text-stone-400 mb-1.5">Arena Stage</div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(Object.keys(STAGES) as StageId[]).map((sid) => (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => {
                          engineRef.current?.audio.playMenuClick();
                          setStageId(sid);
                        }}
                        className={`py-1.5 px-1 text-[11px] font-bold rounded truncate ${
                          stageId === sid
                            ? 'bg-amber-600 text-black'
                            : 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                        }`}
                      >
                        {STAGES[sid].name.split(' ')[0]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                data-start="true"
                onClick={handleLaunchFight}
                className="w-full py-3.5 bg-red-700 hover:bg-red-600 text-white font-display text-2xl rounded border-2 border-amber-500 shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
              >
                <Swords className="w-6 h-6" />
                Enter Arena
              </button>
            </div>

            {/* Player 2 / Arcade Ladder Preview */}
            <div className="bg-stone-950/90 border border-sky-800/70 rounded p-4">
              {mode === 'arcade' ? (
                <>
                  <div className="text-xs text-amber-400 font-semibold uppercase">5-Stage Ladder</div>
                  <div className="font-display text-2xl text-white mb-2">Path to Dark Overlord</div>
                  <div className="space-y-2 text-xs">
                    {ARCADE_LADDER.map((opp, i) => {
                      const label =
                        i === ARCADE_LADDER.length - 1
                          ? 'Dark Overlord (Boss 1.4x)'
                          : `Stage ${i + 1} Challenger`;
                      return (
                        <div
                          key={`${opp}_${i}`}
                          className="flex items-center justify-between px-3 py-2 rounded bg-stone-900 border border-stone-800"
                        >
                          <span className="font-semibold text-stone-200">{label}</span>
                          <span className="text-amber-400">
                            {i === 4 ? 'Boss' : `Match ${i + 1}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-xs text-sky-400 font-semibold uppercase">
                    {mode === 'versus' ? 'Player 2' : 'Training Dummy'}
                  </div>
                  <div className="font-display text-2xl text-white">{p2Char.name}</div>
                  <div className="text-xs text-stone-400 mb-2">
                    {p2Char.title} · {p2Char.element} · HP {p2Char.maxHealth}
                  </div>
                  <FighterPreview fighterId={p2Id} facing={-1} />
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 mt-2 text-xs">
                    <StatRow label="Speed" value={p2Char.stats.speed} color="bg-amber-500" />
                    <StatRow label="Power" value={p2Char.stats.power} color="bg-red-600" />
                    <StatRow label="Defense" value={p2Char.stats.defense} color="bg-sky-500" />
                    <StatRow label="Special" value={p2Char.stats.special} color="bg-purple-500" />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PAUSE & MOVE LIST MODAL */}
      {screen === 'pause' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-lg bg-stone-950 border-2 border-amber-700/80 rounded p-6 shadow-2xl">
            <h2 className="font-display text-3xl text-amber-400 text-center mb-4">
              {showMoveList ? `${CHARACTERS[p1Id].name} Move List` : 'Match Paused'}
            </h2>

            {showMoveList ? (
              <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1 text-xs sm:text-sm">
                {getCharacterMoveList(p1Id).map((m) => (
                  <div
                    key={m.name}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 px-3 py-2 bg-stone-900 border border-stone-800 rounded"
                  >
                    <div>
                      <div className="font-bold text-white">{m.name}</div>
                      <div className="text-xs text-stone-400">{m.note}</div>
                    </div>
                    <div className="text-amber-400 font-mono text-xs whitespace-nowrap">{m.input}</div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setShowMoveList(false)}
                  className="w-full mt-3 py-2.5 bg-stone-800 hover:bg-stone-700 rounded font-bold text-white"
                >
                  Back to Pause Menu
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.audio.playMenuClick();
                    engineRef.current?.setScreen('fight');
                  }}
                  className="py-3 bg-red-700 hover:bg-red-600 text-white font-display text-xl rounded border border-amber-500"
                >
                  Resume Match
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.audio.playMenuClick();
                    setShowMoveList(true);
                  }}
                  className="py-2.5 bg-stone-900 hover:bg-stone-800 text-amber-200 font-semibold rounded border border-stone-700"
                >
                  Move List ({CHARACTERS[p1Id].name})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.audio.playMenuClick();
                    setShowSettings(true);
                  }}
                  className="py-2.5 bg-stone-900 hover:bg-stone-800 text-stone-200 font-semibold rounded border border-stone-700"
                >
                  Settings
                </button>
                <button
                  type="button"
                  onClick={handleRematch}
                  className="py-2.5 bg-stone-900 hover:bg-stone-800 text-stone-200 font-semibold rounded border border-stone-700"
                >
                  Restart Match
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current?.audio.playMenuClick();
                    engineRef.current?.setScreen('menu');
                  }}
                  className="py-2.5 bg-stone-900 hover:bg-stone-800 text-stone-400 font-semibold rounded border border-stone-800"
                >
                  Main Menu
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RESULT SCREEN */}
      {screen === 'result' && matchResult && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-xl bg-stone-950 border-2 border-amber-600 rounded p-6 shadow-2xl text-center">
            <div className="text-xs text-amber-400 font-bold uppercase tracking-widest">
              {matchResult.arcadeCleared
                ? 'Tournament Champion'
                : matchResult.flawless
                ? 'Flawless Victory'
                : 'Match Complete'}
            </div>
            <h2 className="font-display text-4xl text-white mt-1 mb-4">
              {matchResult.winnerName} Wins
            </h2>

            <div className="grid grid-cols-3 gap-3 mb-5 text-left">
              <div className="bg-stone-900 border border-stone-800 rounded p-3">
                <div className="text-xs text-stone-400">Damage Dealt</div>
                <div className="font-display text-2xl text-red-400 tabular-nums">
                  {matchResult.p1Stats.damageDealt}
                </div>
              </div>
              <div className="bg-stone-900 border border-stone-800 rounded p-3">
                <div className="text-xs text-stone-400">Longest Combo</div>
                <div className="font-display text-2xl text-amber-400 tabular-nums">
                  {matchResult.p1Stats.longestCombo} Hits
                </div>
              </div>
              <div className="bg-stone-900 border border-stone-800 rounded p-3">
                <div className="text-xs text-stone-400">Perfect Blocks</div>
                <div className="font-display text-2xl text-sky-400 tabular-nums">
                  {matchResult.p1Stats.perfectBlocks}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              {matchResult.mode === 'arcade' &&
                matchResult.winnerIndex === 0 &&
                arcadeStage < ARCADE_LADDER.length - 1 && (
                  <button
                    type="button"
                    data-start="true"
                    onClick={handleNextArcadeMatch}
                    className="px-6 py-3 bg-red-700 hover:bg-red-600 text-white font-display text-xl rounded border border-amber-500"
                  >
                    Next Challenger ({arcadeStage + 2}/{ARCADE_LADDER.length})
                  </button>
                )}
              <button
                type="button"
                onClick={handleRematch}
                className="px-6 py-3 bg-amber-600 hover:bg-amber-500 text-black font-display text-xl rounded flex items-center gap-2"
              >
                <RotateCcw className="w-5 h-5" />
                Rematch
              </button>
              <button
                type="button"
                onClick={() => {
                  setMatchResult(null);
                  engineRef.current?.setScreen('select');
                }}
                className="px-5 py-3 bg-stone-900 hover:bg-stone-800 text-stone-200 font-semibold rounded border border-stone-700"
              >
                Character Select
              </button>
              <button
                type="button"
                onClick={() => {
                  setMatchResult(null);
                  engineRef.current?.setScreen('menu');
                }}
                className="px-5 py-3 bg-stone-900 hover:bg-stone-800 text-stone-400 font-semibold rounded border border-stone-800"
              >
                Main Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/85 p-4">
          <div className="w-full max-w-md bg-stone-950 border-2 border-amber-700 rounded p-6 shadow-2xl space-y-4">
            <h2 className="font-display text-2xl text-amber-400">Settings</h2>

            <label className="flex items-center justify-between text-sm">
              <span>Mute All Audio</span>
              <input
                type="checkbox"
                checked={settings.muted}
                onChange={(e) => updateSettings({ muted: e.target.checked })}
                className="w-5 h-5 accent-red-600"
              />
            </label>

            <label className="block text-sm">
              <div className="flex justify-between mb-1">
                <span>Music Volume</span>
                <span className="tabular-nums">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => updateSettings({ musicVolume: Number(e.target.value) })}
                className="w-full accent-red-600"
              />
            </label>

            <label className="block text-sm">
              <div className="flex justify-between mb-1">
                <span>SFX Volume</span>
                <span className="tabular-nums">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => updateSettings({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-red-600"
              />
            </label>

            <label className="block text-sm">
              <div className="flex justify-between mb-1">
                <span>Touch Button Size</span>
                <span className="tabular-nums">{Math.round(settings.buttonSize * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.35}
                step={0.05}
                value={settings.buttonSize}
                onChange={(e) => updateSettings({ buttonSize: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block text-sm">
              <div className="flex justify-between mb-1">
                <span>Touch Button Opacity</span>
                <span className="tabular-nums">{Math.round(settings.buttonOpacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.25}
                max={0.95}
                step={0.05}
                value={settings.buttonOpacity}
                onChange={(e) => updateSettings({ buttonOpacity: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="flex items-center justify-between text-sm">
              <span>Swap Touch Sides</span>
              <input
                type="checkbox"
                checked={settings.swapTouchSides}
                onChange={(e) => updateSettings({ swapTouchSides: e.target.checked })}
                className="w-5 h-5 accent-amber-500"
              />
            </label>

            <label className="flex items-center justify-between text-sm">
              <span>On-Screen Touch Controls</span>
              <select
                value={settings.showTouchControls}
                onChange={(e) =>
                  updateSettings({
                    showTouchControls: e.target.value as Settings['showTouchControls'],
                  })
                }
                className="bg-stone-900 border border-stone-700 rounded px-2 py-1 text-sm"
              >
                <option value="auto">Auto (Touch Devices)</option>
                <option value="always">Always Show</option>
                <option value="off">Off</option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => setShowSettings(false)}
              className="w-full py-2.5 bg-red-700 hover:bg-red-600 text-white font-bold rounded"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* PORTRAIT ORIENTATION OVERLAY */}
      {isPortrait && (
        <div
          data-testid="portrait-overlay"
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070608] text-center p-8"
        >
          <div className="w-16 h-10 border-2 border-amber-500 rounded-md mb-4 animate-pulse" />
          <h2 className="font-display text-3xl text-amber-400 mb-2">
            Please rotate your phone
          </h2>
          <p className="text-sm text-stone-300 max-w-xs">
            Shadow Realm Tournament is designed for landscape orientation.
          </p>
        </div>
      )}
    </div>
  );
}

function StatRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between text-[11px] text-stone-300 mb-0.5">
        <span>{label}</span>
        <span className="tabular-nums">{value}/10</span>
      </div>
      <div className="h-1.5 bg-stone-800 rounded overflow-hidden">
        <div className={`h-full ${color}`} style={{ width: `${value * 10}%` }} />
      </div>
    </div>
  );
}
