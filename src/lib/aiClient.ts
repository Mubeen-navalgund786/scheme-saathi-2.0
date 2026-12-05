/**
 * Scheme Saathi – AI Client
 *
 * Thin wrapper around the `scheme-assistant` Supabase Edge Function.
 *
 * Security guarantee:
 *  - The OpenAI API key NEVER touches the browser.
 *  - Requests are authenticated automatically via the user's existing Supabase session.
 *  - The caller's JWT is attached by `supabase.functions.invoke`, which reads it
 *    from the already-established Supabase auth session stored in the browser.
 */

import { supabase } from './supabase';
import type { SupportedLanguage } from '../types';

export interface AiHistoryMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiReplyResult {
  /** The AI-generated reply text, or null on error. */
  reply: string | null;
  /** Human-readable error message, or null on success. */
  error: string | null;
  /** True when the error is likely transient (rate limit / network). */
  isRetryable: boolean;
}

/**
 * Sends `userMessage` to the `scheme-assistant` Edge Function and returns the AI reply.
 *
 * @param userMessage  The latest user message (max 1 000 chars).
 * @param language     The currently selected UI language.
 * @param history      Recent conversation turns for context (optional).
 */
export async function invokeAiAssistant(
  userMessage: string,
  language: SupportedLanguage = 'English',
  history: AiHistoryMessage[] = []
): Promise<AiReplyResult> {
  const trimmed = userMessage.trim();
  if (!trimmed) {
    return { reply: null, error: 'Message cannot be empty.', isRetryable: false };
  }

  try {
    const { data, error } = await supabase.functions.invoke('scheme-assistant', {
      body: {
        message: trimmed,
        language,
        history,
      },
    });

    if (error) {
      // FunctionsHttpError carries the edge-function response body
      const body = (error as any)?.context;
      let message: string;
      let retryable = false;

      if (body && typeof body === 'object' && typeof body.error === 'string') {
        message = body.error;
        // Treat rate-limit and network errors as retryable
        retryable =
          body.error.toLowerCase().includes('busy') ||
          body.error.toLowerCase().includes('connection') ||
          body.error.toLowerCase().includes('try again');
      } else if (error.message) {
        message = error.message;
        retryable = true; // likely a network issue
      } else {
        message = 'An unexpected error occurred. Please try again.';
        retryable = true;
      }

      return { reply: null, error: message, isRetryable: retryable };
    }

    const reply =
      data && typeof data.reply === 'string' && data.reply.trim()
        ? data.reply.trim()
        : null;

    if (!reply) {
      return {
        reply: null,
        error: 'The AI returned an empty response. Please try again.',
        isRetryable: true,
      };
    }

    return { reply, error: null, isRetryable: false };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Network error';
    console.error('[aiClient] invokeAiAssistant failed:', msg);
    return {
      reply: null,
      error: 'Could not reach the AI service. Please check your connection.',
      isRetryable: true,
    };
  }
}

/**
 * Converts the app's persisted ChatMessage history into the slim format
 * the Edge Function expects (role + content only, no Scheme objects).
 */
export function buildAiHistory(
  messages: Array<{ role: string; text: string }>
): AiHistoryMessage[] {
  return messages
    .filter((m) => m.role === 'user' || m.role === 'bot' || m.role === 'assistant')
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.text,
    }));
}
