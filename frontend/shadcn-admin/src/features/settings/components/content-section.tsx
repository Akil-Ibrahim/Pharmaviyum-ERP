import { Separator } from '@/components/ui/separator'

type ContentSectionProps = {
  title: string
  desc: string
  children: React.JSX.Element
}

export function ContentSection({ title, desc, children }: ContentSectionProps) {
  return (
    <section className='flex min-h-0 min-w-0 flex-1 flex-col'>
      <header className='flex-none space-y-1'>
        <h2 className='text-lg font-medium'>{title}</h2>
        <p className='text-sm text-muted-foreground'>{desc}</p>
      </header>
      <Separator className='my-4 flex-none' />
      <div className='min-w-0 flex-1 pb-6'>
        <div className='w-full max-w-2xl px-0.5'>{children}</div>
      </div>
    </section>
  )
}
