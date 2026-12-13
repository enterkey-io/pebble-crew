import { TraceLine, TraceTitle } from '../components/ui/trace';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useTransitions } from '../ui/motion';

function ActivityLabel({ label }: { label: string }) {
  const present = useIsPresent();
  const transitions = useTransitions();
  return (
    <motion.div
      className="pc-activity"
      data-settling={!present || undefined}
      initial={transitions.reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={transitions.fade('hover')}
    >
      <TraceLine status="running">
        <TraceTitle>{label}</TraceTitle>
      </TraceLine>
    </motion.div>
  );
}

export function ActivityLine({ active, label }: { active: boolean; label: string }) {
  return (
    <div className="pc-activity-lane">
      <span className="sr-only" role="status" aria-atomic="true">
        {active ? label : ''}
      </span>
      <div aria-hidden="true">
        <AnimatePresence initial={false}>
          {active && <ActivityLabel key="activity" label={label} />}
        </AnimatePresence>
      </div>
    </div>
  );
}
