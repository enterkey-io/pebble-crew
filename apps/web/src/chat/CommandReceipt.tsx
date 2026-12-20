import { Cpu, Terminal } from 'lucide-react';
import { Tool } from '../components/ai-elements/tool';
import { TraceIcon, TraceLine, TraceTitle } from '../components/ui/trace';
import type { TranscriptCard } from './presentation';

/** A slash command's result, kept in the message stream at the moment it ran. */
export type CommandReceipt = {
  id: string;
  sessionId: string;
  at: number;
  command: string;
  output: string;
  /** A switch made in the model picker reads as one line; other output keeps its card. */
  kind: 'model-switch' | 'output';
};

let next = 0;
export function commandReceipt(
  sessionId: string,
  command: string,
  output: string,
  kind: CommandReceipt['kind'] = 'output',
): CommandReceipt {
  return {
    id: `command-${Date.now()}-${next++}`,
    sessionId,
    at: Date.now(),
    command,
    output,
    kind,
  };
}

/** Receipts for one chat as transcript cards, placed between messages by time. */
export function commandCards(receipts: readonly CommandReceipt[], sessionId: string | undefined) {
  return receipts
    .filter((receipt) => receipt.sessionId === sessionId)
    .map<TranscriptCard>((receipt) => ({
      id: receipt.id,
      createdAt: receipt.at,
      content: <CommandReceiptEntry receipt={receipt} />,
    }));
}

function CommandReceiptEntry({ receipt }: { receipt: CommandReceipt }) {
  return (
    <div role="region" aria-label={`${receipt.command} result`} className="min-w-0 max-w-full">
      {receipt.kind === 'model-switch' ? (
        <TraceLine className="my-1">
          <TraceIcon>
            <Cpu />
          </TraceIcon>
          <TraceTitle>{receipt.output}</TraceTitle>
        </TraceLine>
      ) : (
        <Tool
          id={receipt.id}
          icon={Terminal}
          name={receipt.command}
          state="complete"
          output={receipt.output}
          defaultOpen
        />
      )}
    </div>
  );
}
