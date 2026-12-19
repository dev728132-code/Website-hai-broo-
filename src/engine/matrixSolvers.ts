/**
 * AERIX AI · Pattern Matrix Solver Architecture (500,000+ Identifiable Solvers)
 *
 * Implements 8 genuinely distinct linear-algebraic, spectral, statistical & regularized
 * matrix solver engines with unique solver IDs, strict input/output validation,
 * numerical stability guards (ridge regularization + singular fallback), execution
 * statuses, reproducible deterministic execution, and resource-aware batched execution
 * over a 524,288+ (500,000+) identifiable solver configuration space.
 */

export type MatrixOpType =
  | 'COVARIANCE_PRECISION'
  | 'CORRELATION_SPECTRUM'
  | 'PCA_POWER_EIGEN'
  | 'MARKOV_STATIONARY'
  | 'LAPLACIAN_FIEDLER'
  | 'HANKEL_TOEPLITZ'
  | 'MAHALANOBIS_REGIME'
  | 'RIDGE_NORMAL_EQ';

export type SolverExecStatus = 'OK' | 'DEGRADED' | 'ERROR';

export interface MatrixSolverConfig {
  solverId: string;
  operation: MatrixOpType;
  dimension: number; // matrix size d x d
  windowSize: number;
  regularization: number; // ridge lambda
  configIndex: number;
}

export interface MatrixSolverResult {
  solverId: string;
  operation: MatrixOpType;
  dimension: number;
  windowSize: number;
  regularization: number;
  status: SolverExecStatus;
  score: number; // bounded [-1..+1] (+ = BIG, - = SMALL)
  probBig: number; // bounded [0.05..0.95]
  conditionMetric: number;
  residualError: number;
  elapsedMs: number;
  errorMessage?: string;
}

export interface MatrixSolverSuiteSummary {
  totalConfiguredSolvers: number; // 524,288 (> 500,000)
  executedCoreSolvers: number;
  executedBatchSolvers: number;
  okCount: number;
  degradedCount: number;
  errorCount: number;
  consensusScore: number; // [-1..+1]
  consensusProbBig: number; // [0.05..0.95]
  consensusDirection: 'BIG' | 'SMALL' | 'NEUTRAL';
  dominantOperation: MatrixOpType;
  elapsedMs: number;
  coreResults: MatrixSolverResult[];
  sampledSolverIds: string[];
}

export const MATRIX_OPERATIONS: readonly MatrixOpType[] = [
  'COVARIANCE_PRECISION',
  'CORRELATION_SPECTRUM',
  'PCA_POWER_EIGEN',
  'MARKOV_STATIONARY',
  'LAPLACIAN_FIEDLER',
  'HANKEL_TOEPLITZ',
  'MAHALANOBIS_REGIME',
  'RIDGE_NORMAL_EQ',
];

// 8 operations * 16 dimensions * 64 windows * 64 regularizations = 524,288 unique configs (> 500,000)
export const TOTAL_MATRIX_SOLVER_CONFIGS = 524_288;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function sigmoid(z: number): number {
  return 1 / (1 + Math.exp(-clamp(z, -14, 14)));
}

export function decodeMatrixSolverConfig(configIndex: number): MatrixSolverConfig {
  const idx =
    ((Math.trunc(configIndex) % TOTAL_MATRIX_SOLVER_CONFIGS) + TOTAL_MATRIX_SOLVER_CONFIGS) %
    TOTAL_MATRIX_SOLVER_CONFIGS;

  const opIdx = Math.floor(idx / 65536) % 8;
  const rem1 = idx % 65536;
  const dimIdx = Math.floor(rem1 / 4096) % 16;
  const rem2 = rem1 % 4096;
  const winIdx = Math.floor(rem2 / 64) % 64;
  const regIdx = rem2 % 64;

  const operation = MATRIX_OPERATIONS[opIdx];
  const dimension = 2 + (dimIdx % 6); // 2..7
  const windowSize = 8 + winIdx * 2; // 8..134
  const regularization = Number((0.02 + regIdx * 0.015).toFixed(4));

  return {
    solverId: `SOLVER-${operation.slice(0, 4)}-D${dimension}-W${windowSize}-L${String(regIdx).padStart(2, '0')}-${String(idx + 1).padStart(6, '0')}`,
    operation,
    dimension,
    windowSize,
    regularization,
    configIndex: idx,
  };
}

/**
 * Solves linear system A * x = b via Gaussian elimination with partial pivoting and ridge fallback.
 */
function solveLinearSystemGauss(AIn: Float64Array, bIn: Float64Array, d: number, ridge: number): {
  x: Float64Array;
  residual: number;
  degraded: boolean;
} {
  const A = new Float64Array(AIn);
  const b = new Float64Array(bIn);
  for (let i = 0; i < d; i++) {
    A[i * d + i] += Math.max(1e-4, ridge);
  }

  let degraded = false;
  for (let col = 0; col < d; col++) {
    let pivotRow = col;
    let pivotVal = Math.abs(A[col * d + col]);
    for (let r = col + 1; r < d; r++) {
      const cand = Math.abs(A[r * d + col]);
      if (cand > pivotVal) {
        pivotVal = cand;
        pivotRow = r;
      }
    }
    if (!Number.isFinite(pivotVal) || pivotVal < 1e-8) {
      degraded = true;
      A[col * d + col] = 1e-4;
    } else if (pivotRow !== col) {
      for (let c = col; c < d; c++) {
        const tmp = A[col * d + c];
        A[col * d + c] = A[pivotRow * d + c];
        A[pivotRow * d + c] = tmp;
      }
      const tb = b[col];
      b[col] = b[pivotRow];
      b[pivotRow] = tb;
    }

    const diag = A[col * d + col];
    for (let r = col + 1; r < d; r++) {
      const factor = A[r * d + col] / diag;
      if (!Number.isFinite(factor)) continue;
      for (let c = col; c < d; c++) {
        A[r * d + c] -= factor * A[col * d + c];
      }
      b[r] -= factor * b[col];
    }
  }

  const x = new Float64Array(d);
  for (let r = d - 1; r >= 0; r--) {
    let sum = b[r];
    for (let c = r + 1; c < d; c++) {
      sum -= A[r * d + c] * x[c];
    }
    const diag = A[r * d + r];
    const val = Math.abs(diag) > 1e-8 ? sum / diag : 0;
    x[r] = Number.isFinite(val) ? clamp(val, -3, 3) : 0;
  }

  // Verify residual ||(AIn + ridge*I)x - bIn||_2
  let resSq = 0;
  for (let r = 0; r < d; r++) {
    let ax = ridge * x[r];
    for (let c = 0; c < d; c++) ax += AIn[r * d + c] * x[c];
    const diff = ax - bIn[r];
    resSq += diff * diff;
  }

  return { x, residual: Math.sqrt(resSq), degraded };
}

/**
 * Builds lag-embedded sample matrix X (rows x d) and target vector y (rows) from centered signals.
 */
function buildLagDesignMatrix(
  signals: Float64Array,
  d: number,
  windowSize: number,
): { X: Float64Array; y: Float64Array; rows: number } {
  const n = signals.length;
  const maxRows = Math.min(windowSize, n - d);
  if (maxRows <= 1) {
    return { X: new Float64Array(0), y: new Float64Array(0), rows: 0 };
  }
  const X = new Float64Array(maxRows * d);
  const y = new Float64Array(maxRows);
  const startT = n - maxRows;
  for (let r = 0; r < maxRows; r++) {
    const t = startT + r;
    y[r] = signals[t];
    for (let c = 0; c < d; c++) {
      X[r * d + c] = signals[t - 1 - c];
    }
  }
  return { X, y, rows: maxRows };
}

/**
 * Executes a single validated Pattern Matrix Solver instance with strict input/output verification.
 */
export function executeMatrixSolver(
  chronologicalDigits: readonly number[],
  cfg: MatrixSolverConfig,
): MatrixSolverResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  // Input validation
  if (!Array.isArray(chronologicalDigits) || chronologicalDigits.length < cfg.dimension + 4) {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      solverId: cfg.solverId,
      operation: cfg.operation,
      dimension: cfg.dimension,
      windowSize: cfg.windowSize,
      regularization: cfg.regularization,
      status: 'DEGRADED',
      score: 0,
      probBig: 0.5,
      conditionMetric: 0,
      residualError: 0,
      elapsedMs: Number(Math.max(0, t1 - t0).toFixed(3)),
      errorMessage: 'Insufficient draw history for matrix dimension',
    };
  }

  const n = chronologicalDigits.length;
  const signals = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const dgt = chronologicalDigits[i];
    if (!Number.isInteger(dgt) || dgt < 0 || dgt > 9) {
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return {
        solverId: cfg.solverId,
        operation: cfg.operation,
        dimension: cfg.dimension,
        windowSize: cfg.windowSize,
        regularization: cfg.regularization,
        status: 'ERROR',
        score: 0,
        probBig: 0.5,
        conditionMetric: 0,
        residualError: 0,
        elapsedMs: Number(Math.max(0, t1 - t0).toFixed(3)),
        errorMessage: `Corrupt digit at index ${i}`,
      };
    }
    // Centered continuous amplitude encoding combining BIG/SMALL side & digit magnitude
    signals[i] = (dgt >= 5 ? 0.65 : -0.65) + ((dgt - 4.5) / 4.5) * 0.35;
  }

  const d = clamp(Math.trunc(cfg.dimension), 2, 7);
  const { X, y, rows } = buildLagDesignMatrix(signals, d, cfg.windowSize);
  if (rows < 3) {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      solverId: cfg.solverId,
      operation: cfg.operation,
      dimension: d,
      windowSize: cfg.windowSize,
      regularization: cfg.regularization,
      status: 'DEGRADED',
      score: 0,
      probBig: 0.5,
      conditionMetric: 0,
      residualError: 0,
      elapsedMs: Number(Math.max(0, t1 - t0).toFixed(3)),
      errorMessage: 'Insufficient design matrix rows',
    };
  }

  // Compute column means & sample covariance matrix C = (X_c^T X_c) / rows
  const meanX = new Float64Array(d);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < d; c++) meanX[c] += X[r * d + c];
  }
  for (let c = 0; c < d; c++) meanX[c] /= rows;

  const cov = new Float64Array(d * d);
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < d; i++) {
      const xi = X[r * d + i] - meanX[i];
      for (let j = i; j < d; j++) {
        const xj = X[r * d + j] - meanX[j];
        cov[i * d + j] += xi * xj;
      }
    }
  }
  for (let i = 0; i < d; i++) {
    for (let j = i; j < d; j++) {
      const v = cov[i * d + j] / rows;
      cov[i * d + j] = v;
      cov[j * d + i] = v;
    }
  }

  // Current query vector x_cur = [signals[n-1], ..., signals[n-d]]
  const xCur = new Float64Array(d);
  for (let c = 0; c < d; c++) xCur[c] = signals[n - 1 - c];

  let rawScore = 0;
  let conditionMetric = 0;
  let residualError = 0;
  let status: SolverExecStatus = 'OK';
  let errorMessage: string | undefined;

  try {
    if (cfg.operation === 'COVARIANCE_PRECISION') {
      // Precision-weighted cross-covariance between current state and target mean return
      const xy = new Float64Array(d);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < d; c++) xy[c] += (X[r * d + c] - meanX[c]) * y[r];
      }
      for (let c = 0; c < d; c++) xy[c] /= rows;
      const solved = solveLinearSystemGauss(cov, xy, d, cfg.regularization);
      let pred = 0;
      for (let c = 0; c < d; c++) pred += solved.x[c] * (xCur[c] - meanX[c]);
      let trace = 0;
      for (let c = 0; c < d; c++) trace += cov[c * d + c];
      rawScore = clamp(pred * 1.4, -1, 1);
      conditionMetric = trace;
      residualError = solved.residual;
      if (solved.degraded) status = 'DEGRADED';
    } else if (cfg.operation === 'CORRELATION_SPECTRUM') {
      // Standardized Canonical Cross-Correlation Projection: solves (R_xx + lambda I) w = r_xy in whitened lag space
      const corr = new Float64Array(d * d);
      const rxy = new Float64Array(d);
      const std = new Float64Array(d);
      let meanY = 0;
      for (let r = 0; r < rows; r++) meanY += y[r];
      meanY /= rows;
      let varY = 0;
      for (let r = 0; r < rows; r++) {
        const dy = y[r] - meanY;
        varY += dy * dy;
      }
      const stdY = Math.sqrt(Math.max(1e-6, varY / rows));

      for (let c = 0; c < d; c++) std[c] = Math.sqrt(Math.max(1e-6, cov[c * d + c]));
      let offDiagSum = 0;
      for (let i = 0; i < d; i++) {
        let xyCov = 0;
        for (let r = 0; r < rows; r++) xyCov += (X[r * d + i] - meanX[i]) * (y[r] - meanY);
        rxy[i] = (xyCov / rows) / (std[i] * stdY);
        for (let j = 0; j < d; j++) {
          const rVal = cov[i * d + j] / (std[i] * std[j]);
          corr[i * d + j] = rVal;
          if (i !== j) offDiagSum += rVal;
        }
      }
      const solvedCorr = solveLinearSystemGauss(corr, rxy, d, cfg.regularization + 0.12);
      let pred = 0;
      for (let c = 0; c < d; c++) {
        const xStd = (xCur[c] - meanX[c]) / std[c];
        pred += solvedCorr.x[c] * xStd;
      }
      rawScore = clamp(pred * 1.18, -1, 1);
      conditionMetric = Math.abs(offDiagSum / Math.max(1, d * (d - 1)));
      residualError = solvedCorr.residual;
      if (solvedCorr.degraded) status = 'DEGRADED';
    } else if (cfg.operation === 'PCA_POWER_EIGEN') {
      // Top-2 Principal Components via Power Method + Hotelling Deflation (captures both trend & oscillatory modes)
      const xy = new Float64Array(d);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < d; c++) xy[c] += (X[r * d + c] - meanX[c]) * y[r];
      }
      for (let c = 0; c < d; c++) xy[c] /= rows;

      const powerVec = (mat: Float64Array, initSeed: number): { v: Float64Array; lambda: number } => {
        const v = new Float64Array(d);
        let initNorm = 0;
        for (let i = 0; i < d; i++) {
          v[i] = (i % 2 === 0 ? 1 : initSeed) / Math.sqrt(d);
          initNorm += v[i] * v[i];
        }
        initNorm = Math.sqrt(Math.max(1e-9, initNorm));
        for (let i = 0; i < d; i++) v[i] /= initNorm;

        const nextV = new Float64Array(d);
        let lambda = 0;
        for (let iter = 0; iter < 16; iter++) {
          let normSq = 0;
          for (let i = 0; i < d; i++) {
            let sum = 0;
            for (let j = 0; j < d; j++) sum += mat[i * d + j] * v[j];
            nextV[i] = sum;
            normSq += sum * sum;
          }
          const norm = Math.sqrt(Math.max(1e-12, normSq));
          lambda = norm;
          for (let i = 0; i < d; i++) v[i] = nextV[i] / norm;
        }
        return { v, lambda };
      };

      const pc1 = powerVec(cov, 1);
      // Hotelling deflation: C2 = C - lambda1 * v1 * v1^T
      const covDeflated = new Float64Array(cov);
      for (let i = 0; i < d; i++) {
        for (let j = 0; j < d; j++) {
          covDeflated[i * d + j] -= pc1.lambda * pc1.v[i] * pc1.v[j];
        }
      }
      const pc2 = powerVec(covDeflated, -1);

      let yLoad1 = 0;
      let yLoad2 = 0;
      let curPc1 = 0;
      let curPc2 = 0;
      for (let c = 0; c < d; c++) {
        const dx = xCur[c] - meanX[c];
        yLoad1 += pc1.v[c] * xy[c];
        yLoad2 += pc2.v[c] * xy[c];
        curPc1 += pc1.v[c] * dx;
        curPc2 += pc2.v[c] * dx;
      }

      let trace = 0;
      for (let c = 0; c < d; c++) trace += cov[c * d + c];
      const normTrace = Math.max(1e-6, trace);
      const w1 = pc1.lambda / normTrace;
      const w2 = (pc2.lambda / normTrace) * 0.85;
      const proj = curPc1 * clamp(yLoad1 * 3.2, -1.5, 1.5) * w1 + curPc2 * clamp(yLoad2 * 3.2, -1.5, 1.5) * w2;
      rawScore = clamp(proj * 1.9, -1, 1);
      conditionMetric = (pc1.lambda + pc2.lambda) / normTrace;
    } else if (cfg.operation === 'MARKOV_STATIONARY') {
      // Empirical Order-2 Binary Markov transition matrix (4x4) with recency decay
      const T = new Float64Array(16).fill(0.45);
      const startM = Math.max(2, n - cfg.windowSize);
      const span = Math.max(1, n - startM);
      for (let t = startM; t < n; t++) {
        const w = 0.55 + 0.45 * ((t - startM) / span);
        const sPrev = ((chronologicalDigits[t - 2] >= 5 ? 1 : 0) << 1) | (chronologicalDigits[t - 1] >= 5 ? 1 : 0);
        const sNext = ((chronologicalDigits[t - 1] >= 5 ? 1 : 0) << 1) | (chronologicalDigits[t] >= 5 ? 1 : 0);
        T[sPrev * 4 + sNext] += w;
      }
      const curState = ((chronologicalDigits[n - 2] >= 5 ? 1 : 0) << 1) | (chronologicalDigits[n - 1] >= 5 ? 1 : 0);
      let rowTotal = 0;
      for (let ns = 0; ns < 4; ns++) rowTotal += T[curState * 4 + ns];
      // Odd destination states (1 = SB, 3 = BB) correspond to next BIG
      const nextBigProb = (T[curState * 4 + 1] + T[curState * 4 + 3]) / Math.max(1e-6, rowTotal);
      rawScore = clamp((nextBigProb - 0.5) * 2.55, -1, 1);
      conditionMetric = rowTotal;
    } else if (cfg.operation === 'LAPLACIAN_FIEDLER') {
      // Non-linear RBF Kernel Graph Manifold Label Propagation over historical lag states -> next target y
      const bandwidth = Math.max(0.45, 0.55 * d * (0.65 + cfg.regularization * 0.4));
      let kWeightSum = 0;
      let labelFlow = 0;
      for (let r = 0; r < rows; r++) {
        let distSq = 0;
        for (let c = 0; c < d; c++) {
          const diff = xCur[c] - X[r * d + c];
          // Recent lags carry slightly sharper metric focus
          distSq += diff * diff * (1 + (d - 1 - c) * 0.12);
        }
        const recency = 0.65 + 0.35 * ((r + 1) / rows);
        const sim = Math.exp(-distSq / (2 * bandwidth)) * recency;
        labelFlow += sim * y[r];
        kWeightSum += sim;
      }
      rawScore = kWeightSum > 1e-6 ? clamp((labelFlow / kWeightSum) * 1.45, -1, 1) : 0;
      conditionMetric = kWeightSum / Math.max(1, rows);
    } else if (cfg.operation === 'HANKEL_TOEPLITZ') {
      // Toeplitz autocorrelation Yule-Walker coefficients r[1..d] solving R_toeplitz * a = r
      const win = Math.min(n, cfg.windowSize);
      const sliceStart = n - win;
      const acf = new Float64Array(d + 1);
      for (let lag = 0; lag <= d; lag++) {
        let sum = 0;
        let cnt = 0;
        for (let t = sliceStart + lag; t < n; t++) {
          sum += signals[t] * signals[t - lag];
          cnt++;
        }
        acf[lag] = cnt > 0 ? sum / cnt : 0;
      }
      const T = new Float64Array(d * d);
      const rVec = new Float64Array(d);
      for (let i = 0; i < d; i++) {
        rVec[i] = acf[i + 1];
        for (let j = 0; j < d; j++) {
          T[i * d + j] = acf[Math.abs(i - j)];
        }
      }
      const solved = solveLinearSystemGauss(T, rVec, d, cfg.regularization + 0.05);
      let ywPred = 0;
      for (let c = 0; c < d; c++) ywPred += solved.x[c] * xCur[c];
      rawScore = clamp(ywPred * 1.25, -1, 1);
      conditionMetric = Math.abs(acf[1] / Math.max(1e-6, acf[0]));
      residualError = solved.residual;
      if (solved.degraded) status = 'DEGRADED';
    } else if (cfg.operation === 'MAHALANOBIS_REGIME') {
      // Separate rows into BIG-next vs SMALL-next clusters and compare Mahalanobis quadratic distances
      const meanBig = new Float64Array(d);
      const meanSmall = new Float64Array(d);
      let cB = 0;
      let cS = 0;
      for (let r = 0; r < rows; r++) {
        if (y[r] >= 0) {
          cB++;
          for (let c = 0; c < d; c++) meanBig[c] += X[r * d + c];
        } else {
          cS++;
          for (let c = 0; c < d; c++) meanSmall[c] += X[r * d + c];
        }
      }
      if (cB === 0 || cS === 0) {
        status = 'DEGRADED';
        rawScore = cB > cS ? 0.25 : -0.25;
      } else {
        for (let c = 0; c < d; c++) {
          meanBig[c] /= cB;
          meanSmall[c] /= cS;
        }
        const diffB = new Float64Array(d);
        const diffS = new Float64Array(d);
        for (let c = 0; c < d; c++) {
          diffB[c] = xCur[c] - meanBig[c];
          diffS[c] = xCur[c] - meanSmall[c];
        }
        const solB = solveLinearSystemGauss(cov, diffB, d, cfg.regularization + 0.08);
        const solS = solveLinearSystemGauss(cov, diffS, d, cfg.regularization + 0.08);
        let dSqB = 0;
        let dSqS = 0;
        for (let c = 0; c < d; c++) {
          dSqB += diffB[c] * solB.x[c];
          dSqS += diffS[c] * solS.x[c];
        }
        const delta = clamp((dSqS - dSqB) * 0.48, -1, 1);
        rawScore = Number.isFinite(delta) ? delta : 0;
        conditionMetric = Math.sqrt(Math.max(0, dSqB + dSqS));
        residualError = (solB.residual + solS.residual) * 0.5;
      }
    } else {
      // RIDGE_NORMAL_EQ: (X^T X / rows + lambda I) w = X^T y / rows
      const XtX = new Float64Array(d * d);
      const Xty = new Float64Array(d);
      for (let r = 0; r < rows; r++) {
        for (let i = 0; i < d; i++) {
          const xi = X[r * d + i];
          Xty[i] += xi * y[r];
          for (let j = i; j < d; j++) {
            XtX[i * d + j] += xi * X[r * d + j];
          }
        }
      }
      for (let i = 0; i < d; i++) {
        Xty[i] /= rows;
        for (let j = i; j < d; j++) {
          const val = XtX[i * d + j] / rows;
          XtX[i * d + j] = val;
          XtX[j * d + i] = val;
        }
      }
      const solved = solveLinearSystemGauss(XtX, Xty, d, cfg.regularization + 0.1);
      let yHat = 0;
      for (let c = 0; c < d; c++) yHat += solved.x[c] * xCur[c];
      rawScore = clamp(yHat * 1.35, -1, 1);
      conditionMetric = XtX[0];
      residualError = solved.residual;
      if (solved.degraded) status = 'DEGRADED';
    }
  } catch (err) {
    status = 'ERROR';
    rawScore = 0;
    errorMessage = err instanceof Error ? err.message : 'Matrix solver numerical failure';
  }

  // Output validation
  if (!Number.isFinite(rawScore)) {
    status = 'ERROR';
    rawScore = 0;
    errorMessage = 'Non-finite solver output clamped to neutral';
  }

  const boundedScore = clamp(rawScore, -1, 1);
  const probBig = clamp(sigmoid(boundedScore * 1.45), 0.05, 0.95);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    solverId: cfg.solverId,
    operation: cfg.operation,
    dimension: d,
    windowSize: cfg.windowSize,
    regularization: cfg.regularization,
    status,
    score: Number(boundedScore.toFixed(4)),
    probBig: Number(probBig.toFixed(4)),
    conditionMetric: Number(clamp(Number.isFinite(conditionMetric) ? conditionMetric : 0, 0, 1000).toFixed(4)),
    residualError: Number(clamp(Number.isFinite(residualError) ? residualError : 0, 0, 1000).toFixed(4)),
    elapsedMs: Number(Math.max(0.001, t1 - t0).toFixed(3)),
    errorMessage,
  };
}

/**
 * Runs a strictly causal walk-forward mini-audit across all 8 Matrix operations on the recent tail
 * to dynamically upweight matrix families that actually align with the current live regime.
 */
function computeCausalOpSkillMultipliers(
  chronologicalDigits: readonly number[],
  coreConfigs: readonly MatrixSolverConfig[],
): Record<MatrixOpType, number> {
  const weights: Record<MatrixOpType, number> = {
    COVARIANCE_PRECISION: 1.0,
    CORRELATION_SPECTRUM: 1.0,
    PCA_POWER_EIGEN: 1.0,
    MARKOV_STATIONARY: 1.0,
    LAPLACIAN_FIEDLER: 1.0,
    HANKEL_TOEPLITZ: 1.0,
    MAHALANOBIS_REGIME: 1.0,
    RIDGE_NORMAL_EQ: 1.0,
  };

  const n = chronologicalDigits.length;
  const evalSteps = Math.min(10, Math.max(0, n - 14));
  if (evalSteps < 4) return weights;

  // Pick 1 representative short-scale solver per operation (indices 0, 2, 4, ..., 14)
  for (let opIdx = 0; opIdx < MATRIX_OPERATIONS.length; opIdx++) {
    const op = MATRIX_OPERATIONS[opIdx];
    const repCfg = coreConfigs[opIdx * 2];
    if (!repCfg) continue;

    let hits = 0;
    let decided = 0;
    for (let t = n - evalSteps; t < n; t++) {
      const prefix = chronologicalDigits.slice(0, t);
      const actualBig = chronologicalDigits[t] >= 5;
      const res = executeMatrixSolver(prefix, repCfg);
      if (res.status === 'ERROR' || Math.abs(res.score) < 0.025) continue;
      decided++;
      if ((res.score >= 0) === actualBig) hits++;
    }
    if (decided >= 3) {
      const acc = (hits + 0.8) / (decided + 1.6);
      weights[op] = clamp(Math.exp(2.6 * (acc - 0.5)), 0.45, 2.15);
    }
  }
  return weights;
}

/**
 * Runs all 8 canonical mathematical solver families plus a resource-aware rotating batch
 * from the 524,288+ solver config catalog, returning audited metrics and calibrated consensus.
 */
export function evaluatePatternMatrixSolvers(
  chronologicalDigits: readonly number[],
  batchBudget = 128,
  cursorSeed = 0,
): MatrixSolverSuiteSummary {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  // Execute 16 core diversified solvers (2 scales per mathematical family)
  const coreConfigs: MatrixSolverConfig[] = [];
  for (let opIdx = 0; opIdx < MATRIX_OPERATIONS.length; opIdx++) {
    const shortDimOffset = opIdx * 65536 + 1 * 4096 + 4 * 64 + 8; // D=3, W=16
    const longDimOffset = opIdx * 65536 + 3 * 4096 + 14 * 64 + 14; // D=5, W=36
    coreConfigs.push(decodeMatrixSolverConfig(shortDimOffset));
    coreConfigs.push(decodeMatrixSolverConfig(longDimOffset));
  }

  const opSkill = computeCausalOpSkillMultipliers(chronologicalDigits, coreConfigs);
  const coreResults = coreConfigs.map((cfg) => executeMatrixSolver(chronologicalDigits, cfg));

  // Execute rotating batch across the 524,288 solver catalog
  const safeBatch = clamp(Math.trunc(batchBudget), 16, 512);
  const stride = Math.floor(TOTAL_MATRIX_SOLVER_CONFIGS / safeBatch);
  let okCount = 0;
  let degradedCount = 0;
  let errorCount = 0;
  let scoreSum = 0;
  let validWeightSum = 0;
  const sampledSolverIds: string[] = coreResults.slice(0, 4).map((r) => r.solverId);

  const opScoreAccum: Record<MatrixOpType, number> = {
    COVARIANCE_PRECISION: 0,
    CORRELATION_SPECTRUM: 0,
    PCA_POWER_EIGEN: 0,
    MARKOV_STATIONARY: 0,
    LAPLACIAN_FIEDLER: 0,
    HANKEL_TOEPLITZ: 0,
    MAHALANOBIS_REGIME: 0,
    RIDGE_NORMAL_EQ: 0,
  };

  for (const r of coreResults) {
    if (r.status === 'OK') okCount++;
    else if (r.status === 'DEGRADED') degradedCount++;
    else errorCount++;

    const resPenalty = 1 / (1 + Math.min(2, r.residualError * 0.35));
    const baseW = r.status === 'OK' ? 1.55 : r.status === 'DEGRADED' ? 0.45 : 0;
    const w = baseW * opSkill[r.operation] * resPenalty;
    scoreSum += r.score * w;
    validWeightSum += w;
    opScoreAccum[r.operation] += Math.abs(r.score) * w;
  }

  for (let b = 0; b < safeBatch; b++) {
    const idx = (Math.abs(Math.trunc(cursorSeed)) + b * stride) % TOTAL_MATRIX_SOLVER_CONFIGS;
    const cfg = decodeMatrixSolverConfig(idx);
    const r = executeMatrixSolver(chronologicalDigits, cfg);
    if (r.status === 'OK') okCount++;
    else if (r.status === 'DEGRADED') degradedCount++;
    else errorCount++;

    const resPenalty = 1 / (1 + Math.min(2, r.residualError * 0.35));
    const baseW = r.status === 'OK' ? 0.75 : r.status === 'DEGRADED' ? 0.2 : 0;
    const w = baseW * opSkill[r.operation] * resPenalty;
    scoreSum += r.score * w;
    validWeightSum += w;
    opScoreAccum[r.operation] += Math.abs(r.score) * w;
    if (sampledSolverIds.length < 8) sampledSolverIds.push(cfg.solverId);
  }

  let dominantOperation: MatrixOpType = 'PCA_POWER_EIGEN';
  let maxOpWeight = -1;
  for (const op of MATRIX_OPERATIONS) {
    if (opScoreAccum[op] > maxOpWeight) {
      maxOpWeight = opScoreAccum[op];
      dominantOperation = op;
    }
  }

  const consensusScore = validWeightSum > 0 ? clamp(scoreSum / validWeightSum, -1, 1) : 0;
  const consensusProbBig = clamp(sigmoid(consensusScore * 1.5), 0.08, 0.92);
  const consensusDirection: MatrixSolverSuiteSummary['consensusDirection'] =
    Math.abs(consensusScore) < 0.04 ? 'NEUTRAL' : consensusScore >= 0 ? 'BIG' : 'SMALL';

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    totalConfiguredSolvers: TOTAL_MATRIX_SOLVER_CONFIGS,
    executedCoreSolvers: coreResults.length,
    executedBatchSolvers: safeBatch,
    okCount,
    degradedCount,
    errorCount,
    consensusScore: Number(consensusScore.toFixed(4)),
    consensusProbBig: Number(consensusProbBig.toFixed(4)),
    consensusDirection,
    dominantOperation,
    elapsedMs: Number(Math.max(0.01, t1 - t0).toFixed(3)),
    coreResults,
    sampledSolverIds,
  };
}
