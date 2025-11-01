import { useCallback, useEffect, useMemo, useState } from 'react';
import useGameSounds from './hooks/useGameSounds.js';
import './App.css';

const BOARD_SIZE = 9;
const GRID_DIMENSION = 3;
const STORAGE_KEY = 'codex-ttt-state/v1';

const defaultPlayers = [
  { id: 'player-1', name: 'Player One', icon: 'X', color: '#38bdf8' },
  { id: 'player-2', name: 'Player Two', icon: 'O', color: '#facc15' },
];

const winningPatterns = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const createEmptyBoard = () => Array(BOARD_SIZE).fill(null);

const createRecordId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const normalizePlayers = (incoming) =>
  defaultPlayers.map((base, index) => {
    const override = Array.isArray(incoming) ? incoming[index] ?? {} : {};
    const name = typeof override.name === 'string' && override.name.trim().length > 0 ? override.name.trim() : base.name;
    const color = typeof override.color === 'string' && override.color.trim().length > 0 ? override.color : base.color;
    return {
      ...base,
      ...override,
      id: base.id,
      name,
      color,
      icon: base.icon,
    };
  });

const buildScoreboard = (players) => {
  const template = { byPlayer: {}, ties: 0 };
  players.forEach((player) => {
    template.byPlayer[player.id] = 0;
  });
  return template;
};

const mergeScoreboard = (stored, players) => {
  const base = buildScoreboard(players);
  if (!stored || typeof stored !== 'object') {
    return base;
  }

  const merged = { ...base, ties: typeof stored.ties === 'number' ? stored.ties : 0 };
  players.forEach((player) => {
    const value = stored.byPlayer?.[player.id];
    merged.byPlayer[player.id] = typeof value === 'number' ? value : 0;
  });

  return merged;
};

const buildBoardFromMoves = (moves, upto = moves.length) => {
  const board = createEmptyBoard();
  for (let index = 0; index < upto; index += 1) {
    const move = moves[index];
    if (!move) {
      continue;
    }
    board[move.position] = {
      playerId: move.playerId,
      icon: move.icon,
    };
  }
  return board;
};

const evaluateBoard = (board) => {
  for (const pattern of winningPatterns) {
    const [a, b, c] = pattern;
    const value = board[a];
    if (!value) {
      continue;
    }
    if (board[b]?.playerId === value.playerId && board[c]?.playerId === value.playerId) {
      return { playerId: value.playerId, line: pattern };
    }
  }
  return null;
};

const isBoardFull = (board) => board.every((cell) => Boolean(cell));

const formatTimestamp = (iso) => {
  if (!iso) {
    return '--';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '--';
  }
  return `${date.toLocaleDateString()} ${date.toLocaleTimeString()}`;
};

const formatDuration = (start, end) => {
  if (!start || !end) {
    return '--';
  }
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return '--';
  }
  const diffSeconds = Math.max(0, Math.round((endDate - startDate) / 1000));
  if (diffSeconds < 60) {
    return `${diffSeconds}s`;
  }
  const minutes = Math.floor(diffSeconds / 60);
  const seconds = diffSeconds % 60;
  return `${minutes}m ${seconds}s`;
};

const createMoveEntry = (player, position) => ({
  id: createRecordId(),
  playerId: player.id,
  icon: player.icon,
  position,
  row: Math.floor(position / GRID_DIMENSION),
  column: position % GRID_DIMENSION,
  timestamp: new Date().toISOString(),
});

const outcomeLabel = (outcome, players) => {
  if (!outcome) {
    return 'In progress';
  }
  switch (outcome.type) {
    case 'win': {
      const player = players.find((entry) => entry.id === outcome.playerId);
      return player ? `${player.name} won` : 'Victory';
    }
    case 'tie':
      return 'Ended in a tie';
    case 'abandoned':
      return 'Abandoned';
    default:
      return 'In progress';
  }
};

function App() {
  const [players, setPlayers] = useState(() => defaultPlayers.map((player) => ({ ...player })));
  const [board, setBoard] = useState(createEmptyBoard);
  const [currentPlayerIndex, setCurrentPlayerIndex] = useState(0);
  const [currentStartingPlayer, setCurrentStartingPlayer] = useState(0);
  const [moveHistory, setMoveHistory] = useState([]);
  const [gameHistory, setGameHistory] = useState([]);
  const [scoreboard, setScoreboard] = useState(() => buildScoreboard(defaultPlayers));
  const [winner, setWinner] = useState(null);
  const [winningLine, setWinningLine] = useState([]);
  const [startedAt, setStartedAt] = useState(null);
  const [soundsEnabled, setSoundsEnabled] = useState(true);
  const [expandedHistoryId, setExpandedHistoryId] = useState(null);
  const [historyCursor, setHistoryCursor] = useState(0);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const { playMark, playStart, playWin, playTie } = useGameSounds(soundsEnabled);

  const persistState = useCallback(() => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      const payload = {
        players,
        scoreboard,
        gameHistory,
        soundsEnabled,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (error) {
      console.warn('Unable to persist game state', error);
    }
  }, [players, scoreboard, gameHistory, soundsEnabled]);

  const startFreshGame = useCallback(
    ({ starter = 0, playSound = true } = {}) => {
      setBoard(createEmptyBoard());
      setWinner(null);
      setWinningLine([]);
      setMoveHistory([]);
      setCurrentPlayerIndex(starter);
      setCurrentStartingPlayer(starter);
      setStartedAt(new Date().toISOString());
      if (playSound) {
        playStart();
      }
    },
    [playStart],
  );

  useEffect(() => {
    if (hydrated) {
      return;
    }
    if (typeof window === 'undefined') {
      setHydrated(true);
      return;
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const restoredPlayers = normalizePlayers(parsed.players);
        setPlayers(restoredPlayers);
        setScoreboard(mergeScoreboard(parsed.scoreboard, restoredPlayers));
        if (Array.isArray(parsed.gameHistory)) {
          const normalizedHistory = parsed.gameHistory.map((entry) => {
            const playersSnapshot = normalizePlayers(entry.playersSnapshot);
            const iconByPlayer = playersSnapshot.reduce((acc, player) => {
              acc[player.id] = player.icon;
              return acc;
            }, {});
            const moves = Array.isArray(entry.moves)
              ? entry.moves.map((move) => ({
                  ...move,
                  icon: iconByPlayer[move.playerId] ?? move.icon,
                }))
              : [];
            return {
              ...entry,
              playersSnapshot,
              moves,
            };
          });
          setGameHistory(normalizedHistory);
        }
        if (typeof parsed.soundsEnabled === 'boolean') {
          setSoundsEnabled(parsed.soundsEnabled);
        }
      }
    } catch (error) {
      console.warn('Unable to restore saved state', error);
    } finally {
      startFreshGame({ starter: 0, playSound: false });
      setHydrated(true);
    }
  }, [hydrated, startFreshGame]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    persistState();
  }, [persistState, hydrated]);

  const activePlayer = players[currentPlayerIndex] ?? players[0];

  const handleCellClick = (index) => {
    if (winner || board[index]) {
      return;
    }
    const player = players[currentPlayerIndex];
    const move = createMoveEntry(player, index);
    const nextBoard = board.map((cell, cellIndex) =>
      cellIndex === index
        ? {
            playerId: player.id,
            icon: player.icon,
          }
        : cell,
    );
    const updatedMoves = [...moveHistory, move];

    setBoard(nextBoard);
    setMoveHistory(updatedMoves);

    playMark();

    const evaluation = evaluateBoard(nextBoard);
    if (evaluation) {
      setWinningLine(evaluation.line);
      setWinner({ type: 'win', playerId: evaluation.playerId, playerIndex: currentPlayerIndex });
      const finishedAt = new Date().toISOString();
      const gameRecord = {
        id: createRecordId(),
        startedAt,
        finishedAt,
        durationSeconds: startedAt ? Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000)) : null,
        moves: updatedMoves,
        startingPlayerIndex: currentStartingPlayer,
        playersSnapshot: players.map((entry) => ({ ...entry })),
        outcome: { type: 'win', playerId: evaluation.playerId },
      };
      setGameHistory((previous) => [gameRecord, ...previous]);
      setScoreboard((previous) => ({
        byPlayer: {
          ...previous.byPlayer,
          [evaluation.playerId]: (previous.byPlayer[evaluation.playerId] ?? 0) + 1,
        },
        ties: previous.ties,
      }));
      playWin();
      return;
    }

    if (isBoardFull(nextBoard)) {
      setWinner({ type: 'tie' });
      setWinningLine([]);
      const finishedAt = new Date().toISOString();
      const gameRecord = {
        id: createRecordId(),
        startedAt,
        finishedAt,
        durationSeconds: startedAt ? Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000)) : null,
        moves: updatedMoves,
        startingPlayerIndex: currentStartingPlayer,
        playersSnapshot: players.map((entry) => ({ ...entry })),
        outcome: { type: 'tie' },
      };
      setGameHistory((previous) => [gameRecord, ...previous]);
      setScoreboard((previous) => ({
        ...previous,
        ties: previous.ties + 1,
      }));
      playTie();
      return;
    }

    setCurrentPlayerIndex((currentPlayerIndex + 1) % players.length);
  };

  const archiveCurrentGame = useCallback(
    (reason) => {
      if (moveHistory.length === 0) {
        return;
      }
      const finishedAt = new Date().toISOString();
      const gameRecord = {
        id: createRecordId(),
        startedAt,
        finishedAt,
        durationSeconds: startedAt ? Math.max(0, Math.round((Date.parse(finishedAt) - Date.parse(startedAt)) / 1000)) : null,
        moves: moveHistory,
        startingPlayerIndex: currentStartingPlayer,
        playersSnapshot: players.map((entry) => ({ ...entry })),
        outcome: { type: 'abandoned', reason },
      };
      setGameHistory((previous) => [gameRecord, ...previous]);
    },
    [moveHistory, startedAt, currentStartingPlayer, players],
  );

  const handleNewGame = () => {
    if (!winner && moveHistory.length > 0) {
      archiveCurrentGame('new-game');
    }
    const nextStarter = currentStartingPlayer === 0 ? 1 : 0;
    startFreshGame({ starter: nextStarter, playSound: true });
  };

  const handleRestartBoard = () => {
    if (!winner && moveHistory.length > 0) {
      archiveCurrentGame('restart-board');
    }
    startFreshGame({ starter: currentStartingPlayer, playSound: true });
  };

  const handleResetSession = () => {
    const refreshedPlayers = normalizePlayers(players);
    setPlayers(refreshedPlayers);
    setGameHistory([]);
    setScoreboard(buildScoreboard(refreshedPlayers));
    setWinner(null);
    setWinningLine([]);
    setMoveHistory([]);
    setStartedAt(null);
    startFreshGame({ starter: 0, playSound: false });
  };

  const handleToggleSounds = () => {
    setSoundsEnabled((prev) => !prev);
  };

  const handleOpenHistory = () => {
    setHistoryModalOpen(true);
  };

  const handleCloseHistory = () => {
    setHistoryModalOpen(false);
    setExpandedHistoryId(null);
    setHistoryCursor(0);
  };

  const handlePlayerFieldChange = (playerIndex, field, value) => {
    setPlayers((previous) =>
      previous.map((player, index) => {
        if (index !== playerIndex) {
          return player;
        }
        if (field === 'color') {
          return { ...player, color: value };
        }
        if (field === 'name') {
          const trimmed = value.toString().trim();
          return { ...player, name: trimmed || defaultPlayers[index].name };
        }
        return player;
      }),
    );
  };

  const expandedGame = useMemo(
    () => gameHistory.find((entry) => entry.id === expandedHistoryId) ?? null,
    [expandedHistoryId, gameHistory],
  );

  useEffect(() => {
    if (!expandedGame) {
      return;
    }
    setHistoryCursor(expandedGame.moves.length);
  }, [expandedGame]);

  const historyPreviewBoard = useMemo(() => {
    if (!expandedGame) {
      return createEmptyBoard();
    }
    return buildBoardFromMoves(expandedGame.moves, historyCursor);
  }, [expandedGame, historyCursor]);

  const handleResumeFromHistory = () => {
    if (!expandedGame) {
      return;
    }
    const targetMoves = expandedGame.moves.slice(0, historyCursor);
    const resumeBoard = buildBoardFromMoves(expandedGame.moves, historyCursor);
    const starter = expandedGame.startingPlayerIndex ?? 0;
    setPlayers(normalizePlayers(expandedGame.playersSnapshot));
    setBoard(resumeBoard);
    setMoveHistory(targetMoves);
    setWinner(null);
    setWinningLine([]);
    setStartedAt(new Date().toISOString());
    setCurrentStartingPlayer(starter);
    const nextPlayer = (starter + targetMoves.length) % defaultPlayers.length;
    setCurrentPlayerIndex(nextPlayer);
    setExpandedHistoryId(null);
    setHistoryCursor(0);
    setHistoryModalOpen(false);
    playStart();
  };

  const handlePlayAgainWithGame = (game) => {
    setPlayers(normalizePlayers(game.playersSnapshot));
    setExpandedHistoryId(null);
    setHistoryCursor(0);
    setHistoryModalOpen(false);
    startFreshGame({ starter: game.startingPlayerIndex ?? 0, playSound: true });
  };

  const handlePlayAgainPrompt = () => {
    const nextStarter = currentStartingPlayer === 0 ? 1 : 0;
    startFreshGame({ starter: nextStarter, playSound: true });
  };

  const totalMovesMade = moveHistory.length;
  const tieGame = winner?.type === 'tie';
  const sessionLocked = useMemo(() => {
    const byPlayer = scoreboard?.byPlayer ?? {};
    const hasScores = Object.values(byPlayer).some((value) => value > 0);
    const hasTies = (scoreboard?.ties ?? 0) > 0;
    return hasScores || hasTies || moveHistory.length > 0 || gameHistory.length > 0;
  }, [scoreboard, moveHistory, gameHistory]);

  const winningPlayer = useMemo(() => {
    if (winner?.type !== 'win') {
      return null;
    }
    return players.find((entry) => entry.id === winner.playerId) ?? null;
  }, [players, winner]);

  const winLineStyle = useMemo(() => {
    if (winner?.type !== 'win' || !Array.isArray(winningLine) || winningLine.length !== GRID_DIMENSION) {
      return null;
    }
    const start = winningLine[0];
    const end = winningLine[winningLine.length - 1];
    const startRow = Math.floor(start / GRID_DIMENSION);
    const startCol = start % GRID_DIMENSION;
    const endRow = Math.floor(end / GRID_DIMENSION);
    const endCol = end % GRID_DIMENSION;

    const gapVar = 'var(--grid-gap)';
    const baseStyle = {
      background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.9), rgba(253, 186, 116, 0.75))',
      boxShadow: '0 0 24px rgba(250, 204, 21, 0.65)',
      borderRadius: '999px',
    };

    if (startRow === endRow) {
      return {
        ...baseStyle,
        top: `calc((((100% - (2 * ${gapVar})) / ${GRID_DIMENSION}) * ${startRow + 0.5}) + (${gapVar} * ${startRow}))`,
        left: `calc(${gapVar} / 2)`,
        right: `calc(${gapVar} / 2)`,
        height: '6px',
        transform: 'translateY(-50%)',
      };
    }

    if (startCol === endCol) {
      return {
        ...baseStyle,
        left: `calc((((100% - (2 * ${gapVar})) / ${GRID_DIMENSION}) * ${startCol + 0.5}) + (${gapVar} * ${startCol}))`,
        top: `calc(${gapVar} / 2)`,
        bottom: `calc(${gapVar} / 2)`,
        width: '6px',
        transform: 'translateX(-50%)',
      };
    }

    const isMainDiagonal = [0, 4, 8].every((index) => winningLine.includes(index));
    if (isMainDiagonal) {
      return {
        ...baseStyle,
        top: '50%',
        left: '50%',
        width: `calc((100% - (2 * ${gapVar})) * 1.414)`,
        height: '6px',
        transform: 'translate(-50%, -50%) rotate(45deg)',
      };
    }

    return {
      ...baseStyle,
      top: '50%',
      left: '50%',
      width: `calc((100% - (2 * ${gapVar})) * 1.414)`,
      height: '6px',
      transform: 'translate(-50%, -50%) rotate(-45deg)',
    };
  }, [winner, winningLine]);

  const summaryMessage = useMemo(() => {
    if (winner?.type === 'win') {
      return `${winningPlayer?.name || 'Player'} lines up three in a row.`;
    }
    if (winner?.type === 'tie') {
      return 'Board locked in a draw. No victors this time.';
    }
    return `${activePlayer?.name || 'Player'} is on the move. First to three in a row claims it.`;
  }, [winner, winningPlayer, activePlayer]);
  const summaryTone = winner?.type === 'win' ? 'win' : winner?.type === 'tie' ? 'tie' : 'progress';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <h1 className="headline">Tic-Tac-Toe Reimagined</h1>
          <p className="subhead">Play, replay, and relive every strategic move.</p>
        </div>
        <button type="button" className="sound-toggle" onClick={handleToggleSounds} aria-pressed={soundsEnabled}>
          {soundsEnabled ? 'Sound: on' : 'Sound: off'}
        </button>
      </header>

      <div className="layout">
        <section className="board-card">
          <header className="board-header">
            <div className="turn-indicator">
              {winner ? (
                <span className="status-pill">
                  {winner.type === 'win'
                    ? `${players.find((entry) => entry.id === winner.playerId)?.name || 'Player'} wins!`
                    : 'It is a tie'}
                </span>
              ) : (
                <span className="status-pill">
                  {activePlayer?.name || 'Player'}&apos;s turn | {totalMovesMade} move{totalMovesMade === 1 ? '' : 's'}
                </span>
              )}
            </div>
            <div className="board-controls">
              <button type="button" onClick={handleNewGame}>
                New game
              </button>
              <button type="button" onClick={handleRestartBoard}>
                Restart board
              </button>
              <button type="button" onClick={handleResetSession}>
                Reset session
              </button>
            </div>
          </header>

          <div className="board-main">
            <div className="board-frame">
              <div className={`board-grid ${winner ? 'board-grid--locked' : ''}`} role="grid" aria-label="Tic tac toe board">
                {board.map((cell, index) => {
                  const cellPlayer = cell ? players.find((entry) => entry.id === cell.playerId) : null;
                  const isWinningCell = winner?.type === 'win' && winningLine.includes(index);
                  const cellLabel = cell
                    ? `${cellPlayer?.name || 'Player'} placed ${cell.icon}`
                    : `Place ${activePlayer?.icon || 'mark'} on row ${Math.floor(index / GRID_DIMENSION) + 1}, column ${
                        (index % GRID_DIMENSION) + 1
                      }`;
                  return (
                    <button
                      key={index}
                      type="button"
                      className={`board-cell ${cell ? 'board-cell--filled' : ''} ${isWinningCell ? 'board-cell--highlight' : ''} ${
                        tieGame ? 'board-cell--tie' : ''
                      }`}
                      onClick={() => handleCellClick(index)}
                      disabled={Boolean(cell) || Boolean(winner)}
                      aria-label={cellLabel}
                    >
                      <span style={{ color: cellPlayer?.color }}>{cell?.icon}</span>
                    </button>
                  );
                })}
              </div>
              {winner?.type === 'win' && winLineStyle ? <div className="win-line" style={winLineStyle} aria-hidden="true" /> : null}
            </div>

            <aside className="board-summary" aria-live="polite">
              <h2 className="board-summary__title">Match summary</h2>
              <p className={`board-summary__message board-summary__message--${summaryTone}`}>{summaryMessage}</p>
              {winner ? (
                <div className="board-summary__actions">
                  <button type="button" onClick={handlePlayAgainPrompt}>
                    Play again
                  </button>
                </div>
              ) : null}
              <div className="scoreboard">
                {players.map((player) => (
                  <div key={player.id} className="score-item">
                    <div className="score-label">
                      <span className="score-icon" style={{ color: player.color }}>
                        {player.icon}
                      </span>
                      <span>{player.name}</span>
                    </div>
                    <div className="score-value">{scoreboard.byPlayer[player.id] ?? 0}</div>
                  </div>
                ))}
                <div className="score-item">
                  <div className="score-label">
                    <span className="score-icon" style={{ color: '#94a3b8' }}>
                      =
                    </span>
                    <span>Ties</span>
                  </div>
                  <div className="score-value">{scoreboard.ties}</div>
                </div>
              </div>
            </aside>
          </div>
        </section>

        <aside className="sidebar">
          <section className="panel">
            <h2>Player setup</h2>
            {sessionLocked ? <p className="player-lock-note">Player names lock once a session starts. Reset the session to edit.</p> : null}
            <div className="player-settings">
              {players.map((player, index) => (
                <div key={player.id} className="player-card">
                  <div className="player-card__header">
                    <span className="player-tag" style={{ borderColor: player.color }}>
                      Player {index + 1} ({player.name || defaultPlayers[index].name})
                    </span>
                  </div>
                  <p className="player-marker">Mark: {player.icon}</p>
                  <label className="field">
                    <span>Name</span>
                    <input
                      type="text"
                      value={player.name}
                      onChange={(event) => handlePlayerFieldChange(index, 'name', event.target.value)}
                      placeholder={`Player ${index + 1}`}
                      disabled={sessionLocked}
                      aria-disabled={sessionLocked}
                      title={sessionLocked ? 'Reset the session to edit player names.' : undefined}
                    />
                  </label>
                  <label className="field">
                    <span>Accent</span>
                    <input
                      type="color"
                      value={player.color}
                      onChange={(event) => handlePlayerFieldChange(index, 'color', event.target.value)}
                      aria-label={`Accent color for ${player.name}`}
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section className="panel history-trigger">
            <h2>Game history</h2>
            <p className="history-note">
              Explore completed matches, move-by-move replays, and resume where you left off.
            </p>
            <button type="button" onClick={handleOpenHistory} disabled={gameHistory.length === 0} aria-disabled={gameHistory.length === 0}>
              {gameHistory.length === 0 ? 'No games yet' : 'Show history'}
            </button>
          </section>
        </aside>
      </div>

      {historyModalOpen ? (
        <div className="dialog-overlay" role="presentation" onClick={handleCloseHistory}>
          <div
            className="dialog-panel history-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="dialog-header">
              <h2 id="history-title">Game history</h2>
              <button type="button" className="dialog-close" onClick={handleCloseHistory} aria-label="Close history dialog">
                Close
              </button>
            </header>
            <div className="dialog-body history-dialog-body">
              {gameHistory.length === 0 ? (
                <p className="empty-state">No games logged yet. Finish a match to see the timeline.</p>
              ) : (
                <ul className="history-list">
                  {gameHistory.map((game) => (
                    <li key={game.id} className={`history-item ${expandedHistoryId === game.id ? 'history-item--active' : ''}`}>
                      <button
                        type="button"
                        className="history-summary"
                        onClick={() => setExpandedHistoryId((current) => (current === game.id ? null : game.id))}
                      >
                        <div>
                          <p className="history-title">{outcomeLabel(game.outcome, game.playersSnapshot)}</p>
                          <p className="history-meta">
                            {formatTimestamp(game.startedAt)} | {game.moves.length} move{game.moves.length === 1 ? '' : 's'}
                          </p>
                        </div>
                        <span className="history-chevron" aria-hidden="true">
                          {expandedHistoryId === game.id ? '^' : 'v'}
                        </span>
                      </button>
                      {expandedHistoryId === game.id ? (
                        <div className="history-details">
                          <div className="history-board" role="grid" aria-label="Replay board">
                            {historyPreviewBoard.map((cell, cellIndex) => {
                              const cellPlayer = cell
                                ? game.playersSnapshot.find((entry) => entry.id === cell.playerId)
                                : null;
                              return (
                                <div key={cellIndex} className="history-cell">
                                  <span style={{ color: cellPlayer?.color }}>{cell?.icon}</span>
                                </div>
                              );
                            })}
                          </div>
                          <ul className="moves-list">
                            <li key="start" className={historyCursor === 0 ? 'active' : ''}>
                              <button type="button" onClick={() => setHistoryCursor(0)}>
                                Start of game
                              </button>
                            </li>
                            {game.moves.map((move, moveIndex) => {
                              const player = game.playersSnapshot.find((entry) => entry.id === move.playerId);
                              const isActive = historyCursor === moveIndex + 1;
                              return (
                                <li key={move.id} className={isActive ? 'active' : ''}>
                                  <button type="button" onClick={() => setHistoryCursor(moveIndex + 1)}>
                                    #{moveIndex + 1} | {player?.name || 'Player'} to ({move.row + 1}, {move.column + 1})
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                          <div className="history-actions">
                            <button type="button" onClick={handleResumeFromHistory} disabled={!expandedGame || historyCursor === expandedGame.moves.length}>
                              Resume from here
                            </button>
                            <button type="button" onClick={() => handlePlayAgainWithGame(game)}>
                              Play again with these players
                            </button>
                          </div>
                          <p className="history-duration">
                            Duration: {formatDuration(game.startedAt, game.finishedAt)} | Outcome:{' '}
                            {outcomeLabel(game.outcome, game.playersSnapshot)}
                          </p>
                        </div>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default App;
