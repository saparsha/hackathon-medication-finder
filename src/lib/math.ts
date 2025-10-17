export type Vector = number[];
export type Matrix = number[][];

export function identityMatrix(size: number): Matrix {
  return Array.from({ length: size }, (_, i) =>
    Array.from({ length: size }, (_, j) => (i === j ? 1 : 0))
  );
}

export function zeroVector(size: number): Vector {
  return Array.from({ length: size }, () => 0);
}

export function addVectors(a: Vector, b: Vector): Vector {
  return a.map((val, idx) => val + (b[idx] ?? 0));
}

export function scaleVector(v: Vector, scalar: number): Vector {
  return v.map((val) => val * scalar);
}

export function dot(a: Vector, b: Vector): number {
  return a.reduce((acc, val, idx) => acc + val * (b[idx] ?? 0), 0);
}

export function matrixVectorMultiply(matrix: Matrix, vector: Vector): Vector {
  return matrix.map((row) => dot(row, vector));
}

export function addMatrices(a: Matrix, b: Matrix): Matrix {
  return a.map((row, i) => row.map((val, j) => val + (b[i]?.[j] ?? 0)));
}

export function outerProduct(vector: Vector): Matrix {
  return vector.map((rowVal) => vector.map((colVal) => rowVal * colVal));
}

export function invertMatrix(matrix: Matrix): Matrix {
  const n = matrix.length;
  const a = matrix.map((row) => [...row]);
  const inverse = identityMatrix(n);

  for (let i = 0; i < n; i += 1) {
    let pivot = a[i][i];
    if (Math.abs(pivot) < 1e-9) {
      for (let j = i + 1; j < n; j += 1) {
        if (Math.abs(a[j][i]) > 1e-9) {
          [a[i], a[j]] = [a[j], a[i]];
          [inverse[i], inverse[j]] = [inverse[j], inverse[i]];
          pivot = a[i][i];
          break;
        }
      }
    }

    const pivotInv = 1 / pivot;
    for (let j = 0; j < n; j += 1) {
      a[i][j] *= pivotInv;
      inverse[i][j] *= pivotInv;
    }

    for (let k = 0; k < n; k += 1) {
      if (k === i) continue;
      const factor = a[k][i];
      for (let j = 0; j < n; j += 1) {
        a[k][j] -= factor * a[i][j];
        inverse[k][j] -= factor * inverse[i][j];
      }
    }
  }

  return inverse;
}
