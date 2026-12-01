
const $ = id => document.getElementById(id);

let rowCount = 3;
let colCount = 3;

const MAX_CELLS = 2500;
const MAX_STEPS = 100;

function notify(text, success = false) {
    $('message').textContent = text;
    $('message').style.color = success ? '#81d49c' : '#ff8888';
}

function buildTable(oldMatrix = null) {
    rowCount = Math.max(1, Math.min(100, Number($('rows').value) || 1));
    colCount = Math.max(1, Math.min(100, Number($('cols').value) || 1));

    $('rows').value = rowCount;
    $('cols').value = colCount;

    if (rowCount * colCount > MAX_CELLS) {
        throw Error('Maksimal 2.500 sel input.');
    }

    let html = '<table class="input-matrix"><thead><tr><th></th>';

    for (let c = 0; c < colCount; c++) {
        html += `<th>KOLOM ${c + 1}</th>`;
    }

    html += '</tr></thead><tbody>';

    for (let r = 0; r < rowCount; r++) {
        html += `<tr><th>BARIS ${r + 1}</th>`;

        for (let c = 0; c < colCount; c++) {
            const value = oldMatrix?.[r]?.[c] ?? 0;

            html += `
                <td>
                    <input type="number" step="any"
                    data-r="${r}" data-c="${c}" value="${value}">
                </td>`;
        }

        html += '</tr>';
    }

    html += '</tbody></table>';
    $('inputTable').innerHTML = html;
}

function readMatrix() {
    const matrix = Array.from(
        {length: rowCount},
        () => Array(colCount).fill(0)
    );

    document.querySelectorAll('#inputTable input').forEach(input => {
        const value = input.value.trim();

        if (value === '') {
            throw Error('Semua kotak tabel harus diisi.');
        }

        const number = Number(value);

        if (!Number.isFinite(number)) {
            throw Error('Angka tidak valid.');
        }

        matrix[Number(input.dataset.r)][Number(input.dataset.c)] = number;
    });

    return matrix;
}

function format(n) {
    if (Math.abs(n) < 1e-10) n = 0;
    return Number(n.toFixed(6)).toString();
}

function clone(matrix) {
    return matrix.map(row => [...row]);
}

/* Satu pasang kurung siku untuk seluruh matriks.
   split menunjukkan posisi garis pemisah matriks gabungan. */
function matrixHTML(matrix, title = '', split = -1) {
    const body = matrix.slice(0, 30).map(row => {
        return '<tr>' + row.slice(0, 30).map((value, index) => {
            return `<td class="${index === split ? 'split' : ''}">
                ${format(value)}
            </td>`;
        }).join('') + '</tr>';
    }).join('');

    return `
        <div class="matrix-block">
            ${title ? `<div class="matrix-title">${title}</div>` : ''}
            <div class="matrix-shell">
                <span class="bracket left"></span>
                <table class="matrix-table"><tbody>${body}</tbody></table>
                <span class="bracket right"></span>
            </div>
        </div>`;
}

function record(log, operation, matrix, split) {
    if (log.length < MAX_STEPS) {
        log.push({
            operation,
            matrix: clone(matrix),
            split
        });
    }
}

function gaussJordan(input, pivotLimit = input[0].length, split = -1) {
    const a = clone(input);
    const log = [];
    const pivots = [];
    const eps = 1e-10;

    record(log, 'Matriks awal', a, split);

    let pivotRow = 0;

    for (let col = 0; col < pivotLimit && pivotRow < a.length; col++) {

        let best = pivotRow;

        for (let r = pivotRow + 1; r < a.length; r++) {
            if (Math.abs(a[r][col]) > Math.abs(a[best][col])) {
                best = r;
            }
        }

        if (Math.abs(a[best][col]) < eps) continue;

        if (best !== pivotRow) {
            [a[best], a[pivotRow]] = [a[pivotRow], a[best]];

            record(
                log,
                `R${pivotRow + 1} ↔ R${best + 1}`,
                a,
                split
            );
        }

        const pivot = a[pivotRow][col];

        if (Math.abs(pivot - 1) > eps) {
            for (let j = 0; j < a[pivotRow].length; j++) {
                a[pivotRow][j] /= pivot;
            }

            record(
                log,
                `R${pivotRow + 1} = R${pivotRow + 1} / (${format(pivot)})`,
                a,
                split
            );
        }

        for (let r = 0; r < a.length; r++) {
            if (r === pivotRow) continue;

            const factor = a[r][col];

            if (Math.abs(factor) < eps) continue;

            for (let j = 0; j < a[r].length; j++) {
                a[r][j] -= factor * a[pivotRow][j];
            }

            const sign = factor >= 0 ? '−' : '+';

            record(
                log,
                `R${r + 1} = R${r + 1} ${sign} ${format(Math.abs(factor))}R${pivotRow + 1}`,
                a,
                split
            );
        }

        pivots.push({row: pivotRow, col});
        pivotRow++;
    }

    return {
        matrix: a,
        pivots,
        rank: pivots.length,
        log
    };
}

function calculateRREF(matrix) {
    const result = gaussJordan(matrix);

    $('result').innerHTML = `
        <div class="result-card">
            <h3>HASIL RREF</h3>
            ${matrixHTML(result.matrix, 'Reduced Row Echelon Form')}
            <div class="result-text">Rank matriks: ${result.rank}</div>
        </div>`;

    return result;
}

function calculateSPL(matrix) {
    const variables = matrix[0].length - 1;

    if (variables < 1) {
        throw Error('SPL membutuhkan kolom konstanta.');
    }

    const result = gaussJordan(
        matrix,
        variables,
        variables
    );

    const a = result.matrix;
    const eps = 1e-8;

    let inconsistent = false;

    for (const row of a) {
        const zero = row.slice(0, variables)
            .every(v => Math.abs(v) < eps);

        if (zero && Math.abs(row[variables]) > eps) {
            inconsistent = true;
        }
    }

    const pivots = result.pivots.filter(p => p.col < variables);
    let summary = '';

    if (inconsistent) {
        summary = '<b>SPL tidak memiliki solusi.</b>';
    } else if (pivots.length < variables) {
        summary = `<b>SPL memiliki tak hingga banyak solusi.</b>
        Jumlah variabel bebas: ${variables - pivots.length}.`;
    } else {
        const values = Array(variables).fill(0);

        pivots.forEach(p => {
            values[p.col] = a[p.row][variables];
        });

        summary = '<b>Solusi tunggal:</b><br>' +
            values.map((v, i) => `x${i + 1} = ${format(v)}`).join('<br>');
    }

    $('result').innerHTML = `
        <div class="result-card">
            <h3>HASIL SISTEM PERSAMAAN LINEAR</h3>
            ${matrixHTML(a, 'Matriks hasil RREF', variables)}
            <div class="result-text">${summary}</div>
        </div>`;

    return result;
}

function calculateInverse(matrix) {
    const n = matrix.length;

    if (matrix.some(row => row.length !== n)) {
        throw Error('Matriks invers harus berbentuk persegi.');
    }

    const augmented = matrix.map((row, i) => [
        ...row,
        ...Array.from({length: n}, (_, j) => i === j ? 1 : 0)
    ]);

    const result = gaussJordan(augmented, n, n);

    const left = result.matrix.map(row => row.slice(0, n));

    const identity = Array.from(
        {length: n},
        (_, i) => Array.from(
            {length: n},
            (_, j) => i === j ? 1 : 0
        )
    );

    const invertible = left.every((row, i) =>
        row.every((value, j) =>
            Math.abs(value - identity[i][j]) < 1e-7
        )
    );

    if (!invertible) {
        $('result').innerHTML = `
            <div class="result-card">
                <h3>MATRIKS TIDAK MEMILIKI INVERS</h3>
                <div class="result-text">
                    Matriks singular atau tidak memiliki rank penuh.
                </div>
                ${matrixHTML(result.matrix, 'Matriks gabungan hasil', n)}
            </div>`;
    } else {
        const inverse = result.matrix.map(row => row.slice(n));

        $('result').innerHTML = `
            <div class="result-card">
                <h3>MATRIKS INVERS (A⁻¹)</h3>
                ${matrixHTML(result.matrix, '[ A | I ] → [ I | A⁻¹ ]', n)}
                ${matrixHTML(inverse, 'Hasil matriks invers')}
            </div>`;
    }

    return result;
}

function showSteps(log) {
    $('stepCount').textContent = log.length + ' LANGKAH';

    $('steps').classList.remove('empty');

    $('steps').innerHTML = log.map((step, i) => `
        <div class="step-item">
            <div class="step-number">LANGKAH ${i + 1}</div>
            <div class="step-operation">${step.operation}</div>
            ${matrixHTML(step.matrix, '', step.split)}
        </div>
    `).join('');

    if (log.length >= MAX_STEPS) {
        $('steps').insertAdjacentHTML(
            'beforeend',
            '<p class="result-text">Tampilan riwayat dibatasi 100 langkah.</p>'
        );
    }
}

$('makeTable').onclick = () => {
    try {
        const old = readMatrix();
        buildTable(old);
        notify('Tabel berhasil diperbarui.', true);
    } catch (error) {
        notify(error.message);
    }
};

$('addRow').onclick = () => {
    try {
        const old = readMatrix();
        old.push(Array(colCount).fill(0));
        $('rows').value = ++rowCount;
        buildTable(old);
        notify('Baris berhasil ditambahkan.', true);
    } catch (error) {
        notify(error.message);
    }
};

$('removeRow').onclick = () => {
    try {
        if (rowCount <= 1) throw Error('Minimal satu baris.');
        const old = readMatrix();
        old.pop();
        $('rows').value = --rowCount;
        buildTable(old);
        notify('Baris berhasil dihapus.', true);
    } catch (error) {
        notify(error.message);
    }
};

$('addCol').onclick = () => {
    try {
        const old = readMatrix();
        if (rowCount * (colCount + 1) > MAX_CELLS) {
            throw Error('Maksimal 2.500 sel.');
        }
        old.forEach(row => row.push(0));
        $('cols').value = ++colCount;
        buildTable(old);
        notify('Kolom berhasil ditambahkan.', true);
    } catch (error) {
        notify(error.message);
    }
};

$('removeCol').onclick = () => {
    try {
        if (colCount <= 1) throw Error('Minimal satu kolom.');
        const old = readMatrix();
        old.forEach(row => row.pop());
        $('cols').value = --colCount;
        buildTable(old);
        notify('Kolom berhasil dihapus.', true);
    } catch (error) {
        notify(error.message);
    }
};

$('example').onclick = () => {
    const mode = $('method').value;

    let matrix;

    if (mode === 'spl') {
        matrix = [[1, 1, 5], [2, -1, 1]];
    } else if (mode === 'inverse') {
        matrix = [[4, 7], [2, 6]];
    } else {
        matrix = [[1, 2, 3], [2, 5, 3], [1, 0, 8]];
    }

    $('rows').value = matrix.length;
    $('cols').value = matrix[0].length;

    buildTable(matrix);
    notify('Contoh matriks berhasil dimasukkan.', true);
};

$('clear').onclick = () => {
    buildTable();

    $('initial').className = 'empty';
    $('initial').textContent = 'Matriks awal akan ditampilkan di sini.';
    $('result').innerHTML = '';

    $('steps').className = 'empty';
    $('steps').textContent = 'Langkah perhitungan akan ditampilkan di sini.';

    $('stepCount').textContent = '0 LANGKAH';

    notify('');
};

$('calculate').onclick = () => {
    try {
        const matrix = readMatrix();
        const method = $('method').value;

        let result;

        $('initial').className = '';

        if (method === 'rref') {
            $('initial').innerHTML = matrixHTML(matrix, 'MATRIKS AWAL');
            result = calculateRREF(matrix);
        } else if (method === 'spl') {
            const split = matrix[0].length - 1;

            $('initial').innerHTML = matrixHTML(
                matrix,
                'MATRIKS AWAL SPL',
                split
            );

            result = calculateSPL(matrix);
        } else {
            const n = matrix.length;

            if (matrix.some(row => row.length !== n)) {
                throw Error('Matriks invers harus persegi.');
            }

            const augmented = matrix.map((row, i) => [
                ...row,
                ...Array.from({length: n}, (_, j) => i === j ? 1 : 0)
            ]);

            $('initial').innerHTML = matrixHTML(
                augmented,
                'MATRIKS GABUNGAN AWAL [ A | I ]',
                n
            );

            result = calculateInverse(matrix);
        }

        showSteps(result.log);
        notify('Perhitungan berhasil diselesaikan.', true);

    } catch (error) {
        notify(error.message);
    }
};

buildTable();
