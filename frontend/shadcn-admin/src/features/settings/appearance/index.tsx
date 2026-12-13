import { ContentSection } from '../components/content-section'
import { ConfigDrawer } from '@/components/config-drawer'
import { AppearanceForm } from './appearance-form'

export function SettingsAppearance() {
  return (
    <ContentSection
      title='Appearance'
      desc='Customize the appearance of the app. Automatically switch between day
          and night themes.'
    >
      <div className='space-y-6'>
        <AppearanceForm />
        <div className='space-y-2 border-t pt-6'>
          <h3 className='text-sm font-medium'>Advanced layout preferences</h3>
          <p className='text-sm text-muted-foreground'>
            Configure sidebar style, layout density, and interface direction.
          </p>
          <ConfigDrawer triggerLabel='Open layout preferences' />
        </div>
      </div>
    </ContentSection>
  )
}
