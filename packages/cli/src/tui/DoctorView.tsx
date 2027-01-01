import { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import type { DoctorReport } from '@probe/shared';

interface DoctorViewProps {
  initialReport: DoctorReport;
  check: () => Promise<DoctorReport>;
  onQuit: () => void;
}

const STATUS_COLOR = { ok: 'green', warn: 'yellow', error: 'red' } as const;
const STATUS_ICON = { ok: '✓', warn: '!', error: '✗' } as const;

export function DoctorView({ initialReport, check, onQuit }: DoctorViewProps) {
  const [report, setReport] = useState(initialReport);
  const [rerunning, setRerunning] = useState(false);

  useInput((input, key) => {
    if (input === 'q' || (key.ctrl && input === 'c')) {
      onQuit();
      return;
    }
    if (input === 'r' && !rerunning) {
      setRerunning(true);
      void check().then(setReport).finally(() => setRerunning(false));
    }
  });

  return (
    <Box flexDirection="column" paddingX={1} paddingY={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">probe doctor</Text>
        <Text dimColor>  {report.platform}/{report.arch} · Node {report.nodeVersion}</Text>
      </Box>
      {report.checks.map((item) => (
        <Box key={item.id} flexDirection="column" marginBottom={1}>
          <Box>
            <Text color={STATUS_COLOR[item.status]}>{STATUS_ICON[item.status]} </Text>
            <Text bold>{item.label}</Text>
            <Text dimColor> — {item.detail}</Text>
          </Box>
          {item.status !== 'ok' && item.fix ? (
            <Box paddingLeft={2}>
              <Text color="yellow">fix: {item.fix}</Text>
            </Box>
          ) : null}
        </Box>
      ))}
      <Box marginTop={1} borderStyle="round" borderColor={report.ok ? 'green' : 'red'} paddingX={1}>
        <Text bold color={report.ok ? 'green' : 'red'}>
          {report.ok ? 'READY' : 'SETUP REQUIRED'}
        </Text>
        <Text dimColor>  [r] re-check  [q] quit{rerunning ? '  (checking...)' : ''}</Text>
      </Box>
    </Box>
  );
}
