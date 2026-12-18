import { useForm } from 'react-hook-form'
import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'

type Values = { email: string }

function FormHarness({ includeDescription }: { includeDescription: boolean }) {
  const form = useForm<Values>({ defaultValues: { email: '' } })

  return (
    <Form {...form}>
      <form>
        <FormField
          control={form.control}
          name='email'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl aria-describedby='external-help'>
                <Input {...field} />
              </FormControl>
              {includeDescription && (
                <FormDescription>Enter your work email address.</FormDescription>
              )}
              <FormMessage />
            </FormItem>
          )}
        />
        <p id='external-help'>Additional account guidance.</p>
        <button
          type='button'
          onClick={() =>
            form.setError('email', {
              type: 'manual',
              message: 'Enter a valid email address.',
            })
          }
        >
          Set field error
        </button>
      </form>
    </Form>
  )
}

describe('Form accessibility relationships', () => {
  it(
    'links the control to a rendered description and preserves caller descriptions',
    async () => {
      const { getByRole, getByText } = await render(
        <FormHarness includeDescription />
      )
      const input = getByRole('textbox', { name: 'Email' })

      await expect
        .element(getByText('Enter your work email address.'))
        .toBeInTheDocument()
      const inputElement = input.element()
      const describedBy = inputElement.getAttribute('aria-describedby') ?? ''

      expect(describedBy.split(/\\s+/)).toContain('external-help')
      expect(describedBy.split(/\\s+/)).toContain(
        `${inputElement.id}-form-item-description`
      )
    }
  )

  it(
    'does not reference an absent description and links the validation message',
    async () => {
      const { getByRole, getByText } = await render(
        <FormHarness includeDescription={false} />
      )
      const input = getByRole('textbox', { name: 'Email' })

      await expect
        .element(input)
        .toHaveAttribute('aria-describedby', 'external-help')
      await expect.element(input).not.toHaveAttribute('aria-invalid', 'true')

      await userEvent.click(getByRole('button', { name: 'Set field error' }))

      await expect.element(input).toHaveAttribute('aria-invalid', 'true')
      await expect
        .element(getByText('Enter a valid email address.'))
        .toBeInTheDocument()
      const inputElement = input.element()
      const describedBy = inputElement.getAttribute('aria-describedby') ?? ''

      expect(describedBy.split(/\\s+/)).toContain('external-help')
      expect(describedBy.split(/\\s+/)).toContain(
        `${inputElement.id}-form-item-message`
      )
      expect(describedBy.split(/\\s+/)).not.toContain(
        `${inputElement.id}-form-item-description`
      )
    }
  )
})
