import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, type RenderResult } from 'vitest-browser-react'
import { type Locator, userEvent } from 'vitest/browser'
import { SignUpForm } from './sign-up-form'

const toastMocks = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
}))

vi.mock('sonner', () => ({ toast: toastMocks }))

describe('SignUpForm', () => {
  let screen: RenderResult
  let firstNameInput: Locator
  let lastNameInput: Locator
  let jobTitleInput: Locator
  let emailInput: Locator
  let passwordInput: Locator
  let confirmPasswordInput: Locator
  let submitButton: Locator

  beforeEach(async () => {
    vi.clearAllMocks()
    screen = await render(<SignUpForm />)
    firstNameInput = screen.getByRole('textbox', { name: /^First name$/i })
    lastNameInput = screen.getByRole('textbox', { name: /^Last name$/i })
    jobTitleInput = screen.getByRole('textbox', { name: /^Job title$/i })
    emailInput = screen.getByRole('textbox', { name: /^Email$/i })
    passwordInput = screen.getByLabelText(/^Password$/i)
    confirmPasswordInput = screen.getByLabelText(/^Confirm password$/i)
    submitButton = screen.getByRole('button', {
      name: /^Create ESSENTYS account$/i,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders all required registration fields', async () => {
    for (const field of [
      firstNameInput,
      lastNameInput,
      jobTitleInput,
      emailInput,
      passwordInput,
      confirmPasswordInput,
      submitButton,
    ]) {
      await expect.element(field).toBeInTheDocument()
    }
  })

  it('validates missing profile and credential fields', async () => {
    await userEvent.click(submitButton)

    await expect.element(screen.getByText('Enter your first name.')).toBeInTheDocument()
    await expect.element(screen.getByText('Enter your last name.')).toBeInTheDocument()
    await expect.element(screen.getByText('Enter your job title.')).toBeInTheDocument()
    await expect.element(screen.getByText('Please enter your email.')).toBeInTheDocument()
    await expect.element(screen.getByText('Password must contain at least 12 characters.')).toBeInTheDocument()
    await expect.element(screen.getByText('Please confirm your password.')).toBeInTheDocument()
  })

  it('shows a mismatch error when passwords do not match', async () => {
    await userEvent.fill(firstNameInput, 'Alex')
    await userEvent.fill(lastNameInput, 'Morgan')
    await userEvent.fill(jobTitleInput, 'Infrastructure Administrator')
    await userEvent.fill(emailInput, 'alex@example.com')
    await userEvent.fill(passwordInput, 'strong-password-2027')
    await userEvent.fill(confirmPasswordInput, 'different-password-2027')

    await userEvent.click(submitButton)
    await expect
      .element(screen.getByText("Passwords don't match."))
      .toBeInTheDocument()
  })

  it('submits the ESSENTYS registration payload', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ message: 'If registration can be completed, a verification email will be sent.' }),
        { status: 202 }
      )
    )
    vi.stubGlobal('fetch', fetchMock)

    await userEvent.fill(firstNameInput, 'Alex')
    await userEvent.fill(lastNameInput, 'Morgan')
    await userEvent.fill(jobTitleInput, 'Infrastructure Administrator')
    await userEvent.fill(emailInput, 'alex@example.com')
    await userEvent.fill(passwordInput, 'strong-password-2027')
    await userEvent.fill(confirmPasswordInput, 'strong-password-2027')
    await userEvent.click(submitButton)

    await vi.waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/essentys/auth/register',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          first_name: 'Alex',
          last_name: 'Morgan',
          job_title: 'Infrastructure Administrator',
          email: 'alex@example.com',
          password: 'strong-password-2027',
          password_confirmation: 'strong-password-2027',
        }),
      })
    )
    expect(toastMocks.success).toHaveBeenCalledOnce()
  })

  it('reports registration errors and re-enables the submit button', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ detail: 'Registration unavailable' }),
        { status: 503 }
      )
    )
    vi.stubGlobal('fetch', fetchMock)

    await userEvent.fill(firstNameInput, 'Alex')
    await userEvent.fill(lastNameInput, 'Morgan')
    await userEvent.fill(jobTitleInput, 'Administrator')
    await userEvent.fill(emailInput, 'alex@example.com')
    await userEvent.fill(passwordInput, 'strong-password-2027')
    await userEvent.fill(confirmPasswordInput, 'strong-password-2027')

    await userEvent.click(submitButton)
    await vi.waitFor(() => expect(submitButton).toBeEnabled())
    expect(toastMocks.error).toHaveBeenCalledWith('Registration unavailable')
  })
})
