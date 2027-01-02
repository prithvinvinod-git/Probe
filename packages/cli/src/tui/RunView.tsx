import { useEffect, useMemo, useState } from 'react';
import { Box, Text, useInput } from 'ink';
import type { ProbeEvent } from '@probe/shared';

interface RunViewProps {
  runId: string;
  spec: string;
  serverUrl: string;
  subscribe: (listener: (event: ProbeEvent, seq: number) => void) => () => void;
  replay: (listener: (event: ProbeEvent, seq: number) => void) => void;
  onCancel: () => void;
}

interface StepRow {
  id: string;
  title: string;
  status: 'running' | 'passed' | 'failed' | 'skipped';
  durationMs?: number;
  error?: string;
}

function statusColor(status: StepRow['status']): string {
  switch (status) {
    case 'passed': return 'green';
    case 'failed': return 'red';
    case 'skipped': return 'yellow';
    default: return 'cyan';
  }
}

function statusIcon(status: StepRow['status']): string {
  switch (status) {
    case 'passed': return '✓';
    case 'failed': return '✗';
    case 'skipped': return '○';
    default: return '•';
  }
}

export function RunView({ runId, spec, serverUrl, subscribe, replay, onCancel }: RunViewProps) {
  const [steps, setSteps] = useState<StepRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [frames, setFrames] = useState(0);
  const [lastFrame, setLastFrame] = useState<string | null>(null);
  const [runStatus, setRunStatus] = useState<string>('running');
  const [stage, setStage] = useState<string>('RUNNING');

  useInput((input, key) => {
    if (input === 'q' || (key.ctrl && input === 'c')) {
      onCancel();
    }
  });

  useEffect(() => {
    const apply = (event: ProbeEvent) => {
      if (event.runId !== runId) return;
      if (event.type === 'run.stage') setStage(event.stage);
      if (event.type === 'step.started') {
        setSteps((prev) => {
          const next = prev.filter((s) => !(s.title === event.title && s.status === 'running'));
          next.push({ id: `${event.spec}:${event.title}:${next.length}`, title: event.title, status: 'running' });
          return next.slice(-18);
        });
      }
      if (event.type === 'step.finished') {
        setSteps((prev) => {
          const idx = [...prev].reverse().findIndex((s) => s.title === event.title && s.status === 'running');
          if (idx === -1) {
            return [...prev, { id: `${event.spec}:${event.title}:${prev.length}`, title: event.title, status: event.status, durationMs: event.durationMs, error: event.error }].slice(-18);
          }
          const real = prev.length - 1 - idx;
          const copy = [...prev];
          copy[real] = { ...copy[real]!, status: event.status, durationMs: event.durationMs, error: event.error };
          return copy;
        });
        if (event.error) setErrors((prev) => [...prev.slice(-4), event.error!]);
      }
      if (event.type === 'frame') {
        setFrames((n) => n + 1);
        setLastFrame(`frame #${event.seq} (${Math.round(event.imageBase64.length / 1024)} KB base64)`);
      }
      if (event.type === 'error') {
        setErrors((prev) => [...prev.slice(-4), event.message]);
      }
      if (event.type === 'run.finished') {
        setRunStatus(event.status);
      }
    };
    replay(apply);
    const unsub = subscribe(apply);
    return unsub;
  }, [runId, replay, subscribe]);

  const counts = useMemo(() => {
    const passed = steps.filter((s) => s.status === 'passed').length;
    const failed = steps.filter((s) => s.status === 'failed').length;
    const running = steps.filter((s) => s.status === 'running').length;
    return { passed, failed, running };
  }, [steps]);

  return (
    <Box flexDirection="column" paddingX={1} paddingY={1}>
      <Box marginBottom={1}>
        <Text bold color="cyan">probe run</Text>
        <Text dimColor>  {runId.slice(0, 8)} · {stage}</Text>
      </Box>
      <Box marginBottom={1} flexDirection="column">
        <Text dimColor>spec: {spec}</Text>
        <Text dimColor>live: {serverUrl}/api/runs/{runId}/stream (WS) · {serverUrl}/api/runs/{runId}/events (SSE)</Text>
      </Box>

      <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1} marginBottom={1}>
        <Text bold>Steps</Text>
        {steps.length === 0 ? <Text dimColor>Waiting for events...</Text> : null}
        {steps.slice(-12).map((step) => (
          <Box key={step.id}>
            <Text color={statusColor(step.status)}>{statusIcon(step.status)} </Text>
            <Text>{step.title.slice(0, 90)}</Text>
            {step.durationMs !== undefined ? <Text dimColor> {step.durationMs}ms</Text> : null}
          </Box>
        ))}
      </Box>

      <Box flexDirection="column" borderStyle="round" borderColor="gray" paddingX={1} marginBottom={1}>
        <Text bold>Live frames</Text>
        <Text dimColor>{frames > 0 ? `${frames} frame(s) captured · ${lastFrame ?? ''}` : 'No frames yet (screenshots are captured during execution).'}</Text>
      </Box>

      {errors.length > 0 ? (
        <Box flexDirection="column" borderStyle="round" borderColor="red" paddingX={1} marginBottom={1}>
          <Text bold color="red">Errors</Text>
          {errors.slice(-3).map((err, i) => (
            <Text key={i} color="red">{err.slice(0, 220)}</Text>
          ))}
        </Box>
      ) : null}

      <Box borderStyle="round" borderColor={runStatus === 'passed' ? 'green' : runStatus === 'running' ? 'cyan' : 'red'} paddingX={1}>
        <Text bold color={runStatus === 'passed' ? 'green' : runStatus === 'running' ? 'cyan' : 'red'}>
          {runStatus.toUpperCase()}
        </Text>
        <Text dimColor>  passed={counts.passed} failed={counts.failed} running={counts.running} frames={frames}  [q] cancel/quit</Text>
      </Box>
    </Box>
  );
}
