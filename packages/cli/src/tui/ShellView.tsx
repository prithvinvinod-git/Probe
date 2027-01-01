import { useState } from 'react';
import { Box, Text, useInput } from 'ink';

const COMMANDS = [
  { cmd: 'probe init', phase: 'Phase 1', desc: 'Create probe.config.ts and local workspace' },
  { cmd: 'probe doctor', phase: 'Phase 1', desc: 'Check OS/arch, Docker, Postgres, browsers, AI key' },
  { cmd: 'probe dashboard', phase: 'Phase 1', desc: 'Start local core server for the PWA dashboard' },
  { cmd: 'probe scan <url>', phase: 'Phase 3', desc: 'Crawl URL + index repo into AppMap / CodeGraph' },
  { cmd: 'probe run <url>', phase: 'Phase 5', desc: 'Full loop: scan → plan → generate → run → report' },
  { cmd: 'probe heal', phase: 'Phase 6', desc: 'Review and apply AI-generated fix diffs' },
];

export function ShellView({ onQuit }: { onQuit: () => void }) {
  const [selected, setSelected] = useState(0);

  useInput((input, key) => {
    if (input === 'q' || key.ctrl && input === 'c') onQuit();
    if (key.upArrow) setSelected((s) => Math.max(0, s - 1));
    if (key.downArrow) setSelected((s) => Math.min(COMMANDS.length - 1, s + 1));
  });

  return (
    <Box flexDirection="column" paddingX={1} paddingY={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">PROBE</Text>
        <Text dimColor> — local-first AI Playwright workbench (Phase 1)</Text>
      </Box>
      {COMMANDS.map((item, idx) => (
        <Box key={item.cmd} paddingLeft={1}>
          <Text color={idx === selected ? 'cyan' : undefined} bold={idx === selected}>
            {idx === selected ? '❯ ' : '  '}
            {item.cmd.padEnd(22)}
          </Text>
          <Text dimColor>{item.desc} </Text>
          <Text color={item.phase === 'Phase 1' ? 'green' : 'yellow'}>[{item.phase}]</Text>
        </Box>
      ))}
      <Box marginTop={1}>
        <Text dimColor>[↑/↓] navigate  [q] quit — run a command directly from your terminal</Text>
      </Box>
    </Box>
  );
}
