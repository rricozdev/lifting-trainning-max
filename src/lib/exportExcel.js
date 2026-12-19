import { GROUPS, LIFTS, rankGroup } from './contest.js'

const HEADER_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F1F1F' } }
const HEADER_FONT = { bold: true, color: { argb: 'FFFFFFFF' } }
const EMPTY_FILL = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } }

function styleHeader(cell) {
  cell.fill = HEADER_FILL
  cell.font = HEADER_FONT
  cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
  cell.border = border()
}

function border() {
  const thin = { style: 'thin', color: { argb: 'FFAAAAAA' } }
  return { top: thin, left: thin, bottom: thin, right: thin }
}

function addGroupSheet(workbook, group, participants) {
  const sheet = workbook.addWorksheet(group.shortLabel, {
    views: [{ state: 'frozen', ySplit: 2 }],
  })

  sheet.mergeCells('A1:A2')
  sheet.mergeCells('B1:B2')
  sheet.mergeCells('C1:C2')
  sheet.mergeCells('D1:G1')
  sheet.mergeCells('H1:K1')
  sheet.mergeCells('L1:O1')
  sheet.mergeCells('P1:P2')

  sheet.getCell('A1').value = 'Posición'
  sheet.getCell('B1').value = 'Participante'
  sheet.getCell('C1').value = 'Peso corporal (kg)'
  sheet.getCell('D1').value = 'Sentadilla (squat)'
  sheet.getCell('H1').value = 'Peso muerto (deadlift)'
  sheet.getCell('L1').value = 'Press de pecho (bench press)'
  sheet.getCell('P1').value = 'Total'

  const subHeaders = ['I1', 'I2', 'I3', 'Mejor']
  for (let liftIndex = 0; liftIndex < 3; liftIndex += 1) {
    const startColumn = 4 + liftIndex * 4
    subHeaders.forEach((label, offset) => {
      sheet.getCell(2, startColumn + offset).value = label
    })
  }

  for (const cell of sheet.getRow(1).values) {
    if (cell && typeof cell === 'object') styleHeader(cell)
  }
  for (let column = 1; column <= 16; column += 1) {
    styleHeader(sheet.getCell(1, column))
    styleHeader(sheet.getCell(2, column))
  }

  const rows = rankGroup(participants, group.id)
  rows.forEach((row, rowIndex) => {
    const excelRow = 3 + rowIndex
    sheet.getCell(excelRow, 1).value = row.position
    sheet.getCell(excelRow, 2).value = row.participant.name
    sheet.getCell(excelRow, 3).value = row.participant.bodyweight
    sheet.getCell(excelRow, 3).numFmt = '0.0'

    LIFTS.forEach((lift, liftIndex) => {
      const startColumn = 4 + liftIndex * 4
      const attempts = row.participant.attempts[lift.id]

      attempts.forEach((attempt, attemptIndex) => {
        const cell = sheet.getCell(excelRow, startColumn + attemptIndex)
        if (attempt.weight === null || attempt.weight === undefined) {
          cell.value = ''
          cell.fill = EMPTY_FILL
        } else {
          cell.value = Number(attempt.weight)
          cell.numFmt = '0.0'
          if (attempt.result === 'valid') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC6EFCE' } }
            cell.font = { bold: true, color: { argb: 'FF006100' } }
          } else if (attempt.result === 'null') {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC7CE' } }
            cell.font = { bold: true, color: { argb: 'FF9C0006' } }
          }
        }
        cell.alignment = { vertical: 'middle', horizontal: 'center' }
        cell.border = border()
      })

      const bestCell = sheet.getCell(excelRow, startColumn + 3)
      bestCell.value = row.best[lift.id]
      bestCell.numFmt = '0.0'
      bestCell.font = { bold: true }
      bestCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE8F1E8' } }
      bestCell.alignment = { vertical: 'middle', horizontal: 'center' }
      bestCell.border = border()
    })

    const totalCell = sheet.getCell(excelRow, 16)
    totalCell.value = row.total
    totalCell.numFmt = '0.0'
    totalCell.font = { bold: true, color: { argb: 'FF111111' } }
    totalCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD9E2F3' } }
    totalCell.alignment = { vertical: 'middle', horizontal: 'center' }
    totalCell.border = border()

    for (let column = 1; column <= 16; column += 1) {
      const cell = sheet.getCell(excelRow, column)
      if (!cell.border) cell.border = border()
      if (column !== 2) cell.alignment = { vertical: 'middle', horizontal: 'center' }
    }
    sheet.getCell(excelRow, 2).alignment = { vertical: 'middle', horizontal: 'left' }
    sheet.getCell(excelRow, 2).border = border()
  })

  if (rows.length === 0) {
    sheet.getCell(3, 1).value = 'Sin participantes en este grupo.'
    sheet.mergeCells('A3:P3')
    sheet.getCell(3, 1).alignment = { horizontal: 'center' }
  }

  const widths = [9, 28, 15]
  for (let i = 0; i < 12; i += 1) widths.push(10)
  widths.push(12)
  widths.forEach((width, index) => {
    sheet.getColumn(index + 1).width = width
  })

  sheet.autoFilter = { from: 'A2', to: 'P2' }
}

export async function exportContestToExcel(participants) {
  const ExcelJSModule = await import('exceljs')
  const ExcelJS = ExcelJSModule.default || ExcelJSModule
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'TrainningMax Cast'
  workbook.created = new Date()

  for (const group of GROUPS) {
    addGroupSheet(workbook, group, participants)
  }

  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  anchor.href = url
  anchor.download = `TrainningMax-Cast-${date}.xlsx`
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}
