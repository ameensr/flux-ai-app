import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToString } from 'react-dom/server'
import {
  ClassicCardHeader,
  ClassicTabularLegend,
  ClassicArcGauge,
  PremiumTooltip,
  classicCardClass,
  classicColor,
  gridPreset,
  axisPreset,
  glowStyle,
  FINTECH_PALETTE,
} from '../report-preview/chartTheme'
import { RankedProgressList } from '../report-preview/RankedProgressList'
import { ChartCallout } from '../report-preview/ChartCallout'
import { ReportNavigator } from '../report-preview/ReportNavigator'
import { ReportHero } from '../report-preview/ReportHero'
import { PrioritiesCarousel } from '../report-preview/PrioritiesCarousel'
import { AnimatedFintechDonut, AnimatedFintechGroupedBar, AnimatedMiniSparkline } from '../report-preview/AnimatedFintechCharts'
import { ReleaseFeaturesModal } from '../ReleaseFeaturesModal'
import { CodeFixesModal } from '../CodeFixesModal'

describe('Soft Modern Fintech Chart Primitives', () => {
  it('applies Soft Modern Fintech palette and card styles for light and dark themes', () => {
    const lightClass = classicCardClass('light', true)
    const darkClass = classicCardClass('dark', true)
    expect(lightClass).toContain('bg-white')
    expect(darkClass).toContain('bg-[#161716]')
    expect(FINTECH_PALETTE.bgLight).toBe('#F2F2F0')
    expect(FINTECH_PALETTE.ink).toBe('#111111')
    expect(FINTECH_PALETTE.lime).toBe('#DDF53A')
    expect(classicColor('lime', 'light')).toBe('#DDF53A')
    expect(classicColor('blue', 'light')).toBe('#7C8B5C')
    expect(classicColor('violet', 'light')).toBe('#D47A5B')
    expect(classicColor('lavender', 'light')).toBe('#D69CA6')
    expect(glowStyle('#7C8B5C', 'light')).toEqual({})
    expect(glowStyle('#9EB078', 'dark')).toEqual({})
  })

  it('renders ClassicCardHeader with inline legend and metric in both themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      const html = renderToString(
        <ClassicCardHeader
          eyebrow="Overview"
          title="Work Distribution"
          theme={theme}
          metric={42}
          legend={[
            { label: 'Support', color: classicColor('blue', theme) },
            { label: 'Features', color: classicColor('violet', theme) },
          ]}
        />,
      )
      expect(html).toContain('Overview')
      expect(html).toContain('Work Distribution')
      expect(html).toContain('42')
      expect(html).toContain('Support')
      expect(html).toContain('Features')
    }
  })

  it('renders ClassicArcGauge and ClassicTabularLegend without crashing', () => {
    const gaugeHtml = renderToString(
      <ClassicArcGauge
        value={88}
        centerLabel="88%"
        centerSublabel="Ready"
        color={classicColor('emerald', 'light')}
        theme="light"
      />,
    )
    expect(gaugeHtml).toContain('88%')
    expect(gaugeHtml).toContain('Ready')

    const legendHtml = renderToString(
      <ClassicTabularLegend
        theme="dark"
        items={[
          { label: 'Approved', value: 410, percent: 70, color: classicColor('blue', 'dark') },
          { label: 'Pending', value: 142, percent: 30, color: classicColor('lavender', 'dark') },
        ]}
      />,
    )
    const stripComments = (s: string) => s.replace(/<!-- -->/g, '')
    expect(stripComments(legendHtml)).toContain('Approved')
    expect(stripComments(legendHtml)).toContain('410')
    expect(stripComments(legendHtml)).toContain('(70%)')
  })

  it('renders PremiumTooltip, RankedProgressList, and ChartCallout cleanly', () => {
    const tooltipHtml = renderToString(
      <PremiumTooltip
        active={true}
        label="Week 12"
        theme="light"
        payload={[{ name: 'Passed', value: 18, color: '#7C8B5C' }]}
      />,
    )
    expect(tooltipHtml).toContain('Week 12')
    expect(tooltipHtml).toContain('Passed')
    expect(tooltipHtml).toContain('18')

    const rankedHtml = renderToString(
      <RankedProgressList
        theme="dark"
        items={[
          { label: 'Closed', count: 12, percent: 75, colorClass: 'bg-[#7C8B5C]' },
          { label: 'Rejected', count: 4, percent: 25, colorClass: 'bg-[#C85E47]' },
        ]}
      />,
    )
    const stripComments = (s: string) => s.replace(/<!-- -->/g, '')
    expect(rankedHtml).toContain('Closed')
    expect(stripComments(rankedHtml)).toContain('75.0%')
    expect(stripComments(rankedHtml)).toContain('Distribution Mix (2 statuses)')
    expect(rankedHtml).not.toContain('text-white')

    const calloutHtml = renderToString(
      <svg>
        <ChartCallout viewBox={{ cx: 100, cy: 80 }} theme="light" title="Peak" value="1,150" />
      </svg>,
    )
    expect(calloutHtml).toContain('PEAK')
    expect(calloutHtml).toContain('1,150')

    expect(gridPreset('light').stroke).toBe('rgba(17,17,17,0.06)')
    expect(gridPreset('dark').stroke).toBe('rgba(255,255,255,0.06)')
    expect(axisPreset(undefined, 'light').axisLine).toBe(false)
    expect(axisPreset(undefined, 'dark').tickLine).toBe(false)
  })

  it('renders ReportNavigator active pill with explicit contrast colors (immune to .light .text-white)', () => {
    const items = [
      { id: 'overview', label: 'Overview', show: true },
      { id: 'kpis', label: 'KPIs', show: true },
    ]
    const lightNav = renderToString(
      <ReportNavigator theme="light" items={items} activeSection="overview" onNavigate={() => {}} />,
    )
    expect(lightNav).toContain('aria-current="page"')
    expect(lightNav).toContain('background-color:#111111;color:#FFFFFF')
    expect(lightNav).not.toContain('text-white')

    const darkNav = renderToString(
      <ReportNavigator theme="dark" items={items} activeSection="kpis" onNavigate={() => {}} />,
    )
    expect(darkNav).toContain('aria-current="page"')
    expect(darkNav).toContain('background-color:#DDF53A;color:#111111')
  })

  it('renders ReportHero cards with real data and Light/Dark fintech styling', () => {
    const DummyCount: React.FC<{ end: number }> = ({ end }) => <span>{end}</span>
    const ref = { current: null }
    for (const theme of ['light', 'dark'] as const) {
      const html = renderToString(
        <ReportHero
          sectionRef={ref}
          visible={true}
          theme={theme}
          projectName="Qaly Engine"
          weekStart="2026-12-14"
          weekEnd="2026-12-20"
          reportMeta={{ status: 'Final' }}
          supportEmails={14}
          newFeatures={8}
          codeFixes={6}
          releaseTotal={8}
          releasePassed={7}
          supportTicketsTotal={6}
          supportResolved={5}
          prodIssuesLastWeek={3}
          qualityStats={{ score: 92, label: 'Excellent', desc: 'Strong quality', color: 'text-green-400' }}
          CountUpNumber={DummyCount}
          onOpenQualityModal={() => {}}
          onScrollNext={() => {}}
        />,
      )
      expect(html).toContain('Support Emails')
      expect(html).toContain('New Release Features')
      expect(html).toContain('Support Fix Testing')
      expect(html).toContain('3 prod issues logged')
      expect(html).toContain('7 of 8 passed')
      expect(html).toContain('5 of 6 resolved')
      expect(html).toContain('grid-cols-1 md:grid-cols-2 lg:grid-cols-3')
      expect(html).not.toContain('text-white')
    }
  })

  it('renders 3D Soft Modern Fintech ReleaseFeaturesModal and CodeFixesModal with real items and no text-white', () => {
    const releaseHtml = renderToString(
      <ReleaseFeaturesModal
        isOpen={true}
        onClose={() => {}}
        projectName="Qaly Engine"
        releaseItems={[
          { id: '1', taskId: 'REL-101', featureName: 'Biometric Passkey Login', assignee: 'Alice', status: 'Passed', priority: 'High' },
          { id: '2', taskId: 'REL-102', featureName: 'Ledger Export API', assignee: 'Bob', status: 'In Progress', priority: 'Medium' },
        ]}
      />,
    )
    expect(releaseHtml).toContain('New Release Features')
    expect(releaseHtml).toContain('Qaly Engine')
    expect(releaseHtml).toContain('Biometric Passkey Login')
    expect(releaseHtml).toContain('REL-101')
    expect(releaseHtml).toContain('50%')
    expect(releaseHtml).not.toContain('text-white')

    const codeFixHtml = renderToString(
      <CodeFixesModal
        isOpen={true}
        onClose={() => {}}
        projectName="Qaly Engine"
        supportTickets={[
          { id: '1', taskId: 'SUP-201', description: 'Fix webhook retry backoff', assignedQA: 'Alice', status: 'Done', priority: 'High' },
          { id: '2', taskId: 'SUP-202', description: 'Resolve CSV encoding', assignedQA: 'Bob', status: 'In Progress', priority: 'Low' },
        ]}
      />,
    )
    expect(codeFixHtml).toContain('Support Fix Testing')
    expect(codeFixHtml).toContain('Qaly Engine')
    expect(codeFixHtml).toContain('Fix webhook retry backoff')
    expect(codeFixHtml).toContain('SUP-201')
    expect(codeFixHtml).toContain('50%')
    expect(codeFixHtml).not.toContain('text-white')
  })

  it('renders PrioritiesCarousel stacked wallet cards with real data and Light/Dark fintech theme', () => {
    const sample = [
      { id: '1', title: 'Regression Sign-off', description: 'Verify payment checkout flows.', owner: 'Ameen', dueDate: '2026-12-30' },
      { id: '2', title: 'API Contract Suite', description: 'Automate webhook payload tests.', owner: 'Sarah', dueDate: '2027-01-02' },
      { id: '3', title: 'Load Stress Run', description: 'Simulate peak traffic.', owner: 'Alex', dueDate: '2027-01-04' },
      { id: '4', title: 'Unmounted Far Card', description: 'Should be windowed out when > 2 away.', owner: 'Sam', dueDate: '2027-01-05' },
    ]
    for (const theme of ['light', 'dark'] as const) {
      const html = renderToString(
        <PrioritiesCarousel priorities={sample} projectName="Atlas" theme={theme} />
      )
      expect(html).toContain('>Regression Sign-off<')
      expect(html).toContain('>API Contract Suite<')
      expect(html).toContain('>Load Stress Run<')
      expect(html).not.toContain('>Unmounted Far Card<')
      expect(html).toContain('aria-roledescription="carousel"')
      expect(html).not.toContain('text-white')
    }

    const emptyHtml = renderToString(<PrioritiesCarousel priorities={[]} theme="light" />)
    expect(emptyHtml).toContain('No priorities set for next week.')
  })

  it('renders AnimatedFintechDonut and AnimatedFintechGroupedBar with live totals and Soft Modern Fintech styles in Light and Dark themes', () => {
    const workData = [
      { name: 'Support Tickets Fix', value: 2, hex: '#D47A5B' },
      { name: 'New Features', value: 4, hex: '#7C8B5C' },
    ]
    const prodData = [
      { category: 'Total Production Issues', lastWeek: 10, mtd: 20 },
      { category: 'Fixes for Validation', lastWeek: 5, mtd: 10 },
      { category: 'Escaped Defects', lastWeek: 5, mtd: 10 },
    ]

    for (const theme of ['light', 'dark'] as const) {
      const donutRaw = renderToString(
        <AnimatedFintechDonut
          data={workData}
          total={6}
          centerSublabel="Total Tasks"
          theme={theme}
          renderKey={1}
          animate={true}
          idPrefix="work-test"
        />,
      )
      const donutHtml = donutRaw.replace(/<!-- -->/g, '')
      expect(donutHtml).toContain('>6<')
      expect(donutHtml).toContain('Total Tasks')
      expect(donutHtml).toContain('Support Tickets Fix')
      expect(donutHtml).toContain('New Features')
      expect(donutHtml).toContain('(33%)')
      expect(donutHtml).toContain('(67%)')
      expect(donutHtml).not.toContain('text-white')

      const barHtml = renderToString(
        <AnimatedFintechGroupedBar
          data={prodData}
          theme={theme}
          renderKey={1}
          animate={true}
        />,
      ).replace(/<!-- -->/g, '')
      expect(barHtml).toContain('Last Week Total')
      expect(barHtml).toContain('>20<')
      expect(barHtml).toContain('MTD Total')
      expect(barHtml).toContain('>40<')
      expect(barHtml).toContain('Live Compare')
      expect(barHtml).not.toContain('text-white')
    }

    const activeLegendHtml = renderToString(
      <ClassicTabularLegend
        theme="dark"
        activeIndex={0}
        onHoverIndex={() => {}}
        items={[
          { label: 'Active', value: 12, percent: 25, color: '#D47A5B' },
          { label: 'Closed', value: 36, percent: 75, color: '#9EB078' },
        ]}
      />,
    )
    expect(activeLegendHtml).toContain('bg-white/[0.06]')
    expect(activeLegendHtml).toContain('opacity-45')
  })

  it('renders AnimatedMiniSparkline cleanly for both curved trends and flat baselines across themes', () => {
    for (const theme of ['light', 'dark'] as const) {
      const curvedHtml = renderToString(
        <AnimatedMiniSparkline data={[22, 34, 28, 50]} color="#7C8B5C" theme={theme} active={true} />,
      )
      expect(curvedHtml).toContain('<svg')
      expect(curvedHtml).toContain('<path')
      expect(curvedHtml).toContain('<circle')
      expect(curvedHtml).not.toContain('text-white')

      const flatHtml = renderToString(
        <AnimatedMiniSparkline data={[43, 43, 43]} color="#D47A5B" theme={theme} />,
      )
      expect(flatHtml).toContain('<svg')
      expect(flatHtml).toContain('<path')
      expect(flatHtml).not.toContain('text-white')
    }
  })
})
