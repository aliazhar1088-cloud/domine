import { useState } from 'react';
import { Calculator, Delete, X } from 'lucide-react';

interface MiniCalculatorProps {
  onClose: () => void;
}

export function MiniCalculator({ onClose }: MiniCalculatorProps) {
  const [calcCurrent, setCalcCurrent] = useState('0');
  const [calcPrevious, setCalcPrevious] = useState<string | null>(null);
  const [calcOperator, setCalcOperator] = useState<string | null>(null);
  const [calcResetNext, setCalcResetNext] = useState(false);

  const formatCalcNumber = (numStr: string) => {
    if (numStr === 'Error') return 'Error';
    if (numStr.length > 12) {
      const parsed = Number(numStr);
      if (!Number.isNaN(parsed)) {
        return Number(parsed.toPrecision(9)).toString();
      }
    }
    return numStr;
  };

  const computeBinary = (aStr: string, bStr: string, op: string) => {
    const a = parseFloat(aStr);
    const b = parseFloat(bStr);
    if (Number.isNaN(a) || Number.isNaN(b)) return 'Error';
    if (op === '+') return String(a + b);
    if (op === '-') return String(a - b);
    if (op === '*') return String(a * b);
    if (op === '/') return b === 0 ? 'Error' : String(a / b);
    if (op === '%') return b === 0 ? 'Error' : String(a % b);
    return bStr;
  };

  const handleClearAll = () => {
    setCalcCurrent('0');
    setCalcPrevious(null);
    setCalcOperator(null);
    setCalcResetNext(false);
  };

  const handleBackspace = () => {
    if (calcCurrent === 'Error' || calcResetNext) {
      setCalcCurrent('0');
      setCalcResetNext(false);
      return;
    }
    setCalcCurrent(calcCurrent.length > 1 ? calcCurrent.slice(0, -1) : '0');
  };

  const handleDigit = (digit: string) => {
    if (calcCurrent === 'Error' || calcResetNext) {
      setCalcCurrent(digit);
      setCalcResetNext(false);
    } else if (calcCurrent === '0') {
      setCalcCurrent(digit);
    } else if (calcCurrent.length < 13) {
      setCalcCurrent(calcCurrent + digit);
    }
  };

  const handleDecimal = () => {
    if (calcCurrent === 'Error' || calcResetNext) {
      setCalcCurrent('0.');
      setCalcResetNext(false);
      return;
    }
    if (!calcCurrent.includes('.')) {
      setCalcCurrent(calcCurrent + '.');
    }
  };

  const handleOperator = (nextOp: string) => {
    if (calcCurrent === 'Error') {
      handleClearAll();
      return;
    }
    if (calcPrevious !== null && calcOperator && !calcResetNext) {
      const res = computeBinary(calcPrevious, calcCurrent, calcOperator);
      setCalcCurrent(res);
      setCalcPrevious(res === 'Error' ? null : res);
    } else {
      setCalcPrevious(calcCurrent);
    }
    setCalcOperator(nextOp);
    setCalcResetNext(true);
  };

  const handleEvaluate = () => {
    if (calcCurrent === 'Error') {
      handleClearAll();
      return;
    }
    if (calcPrevious === null || !calcOperator) return;
    const res = computeBinary(calcPrevious, calcCurrent, calcOperator);
    setCalcCurrent(res);
    setCalcPrevious(null);
    setCalcOperator(null);
    setCalcResetNext(true);
  };

  const opSymbolMap: Record<string, string> = {
    '+': '+',
    '-': '−',
    '*': '×',
    '/': '÷',
    '%': '%',
  };

  return (
    <div className="fixed bottom-4 left-4 sm:left-6 z-50 w-[264px] rounded-2xl bg-slate-900/95 backdrop-blur-md border border-white/25 shadow-2xl p-3 space-y-2.5 animate-fade-up">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-extrabold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
          <Calculator className="w-3.5 h-3.5" />
          <span>Mini Calculator</span>
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close calculator"
          className="w-7 h-7 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="rounded-xl bg-slate-950/90 border border-white/15 px-3 py-2 text-right">
        <div className="text-[11px] text-white/55 min-h-[16px] truncate tabular-nums">
          {calcPrevious !== null && calcOperator
            ? `${formatCalcNumber(calcPrevious)} ${opSymbolMap[calcOperator] || calcOperator}`
            : ''}
        </div>
        <div className="font-display text-2xl font-extrabold text-white truncate tabular-nums">
          {formatCalcNumber(calcCurrent)}
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1.5">
        <button
          type="button"
          onClick={handleClearAll}
          className="h-10 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-300/30 text-rose-200 font-bold text-xs cursor-pointer"
        >
          AC
        </button>
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Backspace"
          className="h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-bold flex items-center justify-center cursor-pointer"
        >
          <Delete className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleOperator('%')}
          className="h-10 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-amber-200 font-bold text-sm cursor-pointer"
        >
          %
        </button>
        <button
          type="button"
          onClick={() => handleOperator('/')}
          className="h-10 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 font-bold text-base cursor-pointer"
        >
          ÷
        </button>

        {['7', '8', '9'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-base tabular-nums cursor-pointer"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('*')}
          className="h-10 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 font-bold text-base cursor-pointer"
        >
          ×
        </button>

        {['4', '5', '6'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-base tabular-nums cursor-pointer"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('-')}
          className="h-10 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 font-bold text-base cursor-pointer"
        >
          −
        </button>

        {['1', '2', '3'].map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-base tabular-nums cursor-pointer"
          >
            {d}
          </button>
        ))}
        <button
          type="button"
          onClick={() => handleOperator('+')}
          className="h-10 rounded-xl bg-cyan-400/20 hover:bg-cyan-400/30 border border-cyan-300/30 text-cyan-200 font-bold text-base cursor-pointer"
        >
          +
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="col-span-2 h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-base tabular-nums cursor-pointer"
        >
          0
        </button>
        <button
          type="button"
          onClick={handleDecimal}
          className="h-10 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-base cursor-pointer"
        >
          .
        </button>
        <button
          type="button"
          onClick={handleEvaluate}
          className="h-10 rounded-xl bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 text-slate-950 font-extrabold text-base shadow cursor-pointer"
        >
          =
        </button>
      </div>
    </div>
  );
}
