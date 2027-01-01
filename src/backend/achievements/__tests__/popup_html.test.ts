import { buildPopupHtml } from '../popup_html'

describe('buildPopupHtml', () => {
  it('escapes texts and the icon URL', () => {
    const html = buildPopupHtml(
      {
        name: '<script>alert(1)</script>',
        description: 'Tom & "Jerry"',
        image_url_unlocked: 'https://example.com/"onerror="x'
      },
      'Achievement unlocked'
    )
    expect(html).not.toContain('<script>')
    expect(html).toContain('Tom &amp; &quot;Jerry&quot;')
    expect(html).toContain('src="https://example.com/&quot;onerror=&quot;x"')
  })

  it('only plays a sound if there is one', () => {
    const achievement = { name: 'A', description: '', image_url_unlocked: '' }
    expect(buildPopupHtml(achievement, '')).not.toContain('<audio')
    expect(
      buildPopupHtml(achievement, '', 'data:audio/wav;base64,AAAA')
    ).toContain('<audio src="data:audio/wav;base64,AAAA" autoplay>')
  })

  it('shows a trophy without an https icon', () => {
    const html = buildPopupHtml(
      { name: 'A', description: '', image_url_unlocked: 'file:///etc/passwd' },
      ''
    )
    expect(html).toContain('🏆')
    expect(html).not.toContain('<img')
  })
})
