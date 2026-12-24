import { LitElement, html, css, customElement, property, query, state } from "lit-element";
import { nothing } from "lit-html";
import { aiCreatorVars, richText, sparkle } from "./styles";
import { canListen, canSpeak, listen, speak, stopSpeaking } from "./speech";

const STR_TITLE = "AI Creator";
const STR_PLACEHOLDER = "Type or say anything";
const STR_PLACEHOLDER_NO_MIC = "Type anything";
const STR_LISTENING = "Listening… speak now";
const STR_MIC_BLOCKED = "The microphone is blocked. Allow it in your browser's site settings, then try again.";
const STR_MIC_FAILED = "I couldn't hear you. Please try again, or type your message.";

/**
 * The chat card: title and subtitle, the messages (slot "messages"), and the input.
 *
 * Events: `chat-send` (detail `{ text }`), `chat-attach` (the paperclip), `close`.
 */
@customElement("ai-creator-chat")
export class AiCreatorChat extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: grid;
                    grid-template-rows: auto 1fr auto auto;
                    background-color: #fff;
                    border-radius: 20px;
                    box-shadow: 0 6px 24px rgba(25, 33, 80, 0.15);
                    overflow: hidden;
                    min-height: 0;
                }
                header {
                    padding: 18px 24px;
                    border-bottom: 1px solid var(--ai-border);
                    display: flex;
                    align-items: center;
                    gap: 12px;
                }
                .avatar {
                    width: 36px;
                    height: 36px;
                    border-radius: 10px;
                    background-color: var(--ai-yellow);
                    display: grid;
                    place-items: center;
                    color: var(--ai-navy);
                }
                h2 {
                    margin: 0;
                    font-size: 18px;
                    font-weight: 700;
                }
                .subtitle {
                    font-size: 13px;
                    color: #6b7590;
                }
                .messages {
                    overflow-y: auto;
                    padding: 20px 24px;
                    display: grid;
                    align-content: start;
                    gap: 14px;
                }
                form {
                    display: flex;
                    gap: 12px;
                    padding: 16px 24px 20px;
                    border-top: 1px solid var(--ai-border);
                }
                .field {
                    flex: 1;
                    display: flex;
                    align-items: center;
                    height: 56px;
                    border: 1px solid var(--ai-border-2);
                    border-radius: 28px;
                    padding: 0 8px 0 20px;
                    background-color: var(--ai-fill-2);
                }
                input {
                    flex: 1;
                    border: none;
                    background: transparent;
                    font-family: inherit;
                    font-size: 15px;
                    color: var(--ai-navy);
                    outline: none;
                    min-width: 0;
                }
                .clip {
                    border: none;
                    background: none;
                    cursor: pointer;
                    color: var(--ai-link);
                    width: 40px;
                    height: 40px;
                    border-radius: 20px;
                }
                .clip:hover {
                    background-color: var(--ai-fill);
                }
                .clip.listening {
                    background-color: var(--ai-red);
                    color: #fff;
                    animation: pulse 1.4s infinite;
                }
                @keyframes pulse {
                    0% {
                        box-shadow: 0 0 0 0 rgba(253, 107, 113, 0.5);
                    }
                    100% {
                        box-shadow: 0 0 0 10px rgba(253, 107, 113, 0);
                    }
                }
                .close {
                    min-height: 44px;
                    border: none;
                    background: none;
                    font-family: inherit;
                    font-size: 14px;
                    font-weight: 500;
                    color: var(--dark-blue-2);
                    text-decoration: underline;
                    cursor: pointer;
                }
                .close:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
                .heading {
                    flex: 1;
                }
                .speaker {
                    display: flex;
                    align-items: center;
                    gap: 6px;
                    border: 1px solid var(--ai-border-2);
                    border-radius: 999px;
                    padding: 8px 14px;
                    background-color: #fff;
                    font-family: inherit;
                    font-size: 13px;
                    font-weight: 600;
                    color: var(--ai-chip-text);
                    cursor: pointer;
                }
                .speaker.on {
                    background-color: var(--ai-navy);
                    border-color: var(--ai-navy);
                    color: #fff;
                }
                .mic-error {
                    padding: 0 24px 16px;
                    font-size: 13px;
                    color: #c23a43;
                }
                .send {
                    width: 56px;
                    height: 56px;
                    border-radius: 28px;
                    border: none;
                    background-color: var(--ai-navy);
                    color: #fff;
                    cursor: pointer;
                    font-size: 20px;
                }
                .send:disabled {
                    opacity: 0.5;
                    cursor: default;
                }
            `,
        ];
    }

    @property({ type: String })
    subtitle: string = "";

    /** A turn is in progress: no sending */
    @property({ type: Boolean })
    pending: boolean = false;

    /** The button that leaves the chat */
    @property({ type: String })
    closeLabel: string = "";
    @property({ type: Boolean })
    closeDisabled: boolean = false;

    /** The language to listen for: "en" or "he" */
    @property({ type: String })
    language: string = "en";

    /** Reading the AI's messages aloud */
    @state() private speaking: boolean = false;
    @state() private listening: boolean = false;
    @state() private micError: string = "";

    private listener: { stop: () => void; abort: () => void } | null = null;
    private spoken = new WeakSet<Element>();

    @query("input")
    input!: HTMLInputElement;

    @query(".messages")
    messages!: HTMLElement;

    /** Scroll to the newest message */
    scrollToEnd() {
        requestAnimationFrame(() => {
            if (this.messages) this.messages.scrollTop = this.messages.scrollHeight;
        });
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        this.stopListening();
        stopSpeaking();
    }

    private onSlotChange() {
        this.scrollToEnd();
        const unread = this.unspoken();
        unread.forEach((message) => this.spoken.add(message));
        if (this.speaking && !this.listening) unread.forEach((message) => speak(message.text));
    }

    /** The AI's messages that haven't been read aloud or passed over */
    private unspoken(): Array<AiCreatorMessage> {
        return Array.from(this.querySelectorAll<AiCreatorMessage>("ai-creator-message")).filter(
            (m) => m.sender === "ai" && !m.typing && m.text && !this.spoken.has(m)
        );
    }

    private toggleSpeaking() {
        this.speaking = !this.speaking;
        if (!this.speaking) {
            stopSpeaking();
            return;
        }
        // start with the message the teacher is looking at
        const messages = Array.from(this.querySelectorAll<AiCreatorMessage>("ai-creator-message")).filter(
            (m) => m.sender === "ai" && !m.typing && m.text
        );
        if (messages.length) speak(messages[messages.length - 1].text);
    }

    private stopListening() {
        if (this.listener) this.listener.abort();
        this.listener = null;
        this.listening = false;
    }

    private toggleListening() {
        if (this.listener) {
            // what was heard stays in the box, to check and send
            this.listener.stop();
            return;
        }
        // or the microphone would hear the AI
        stopSpeaking();
        this.micError = "";
        const before = this.input.value.trim();
        try {
            const listener = listen(this.language, {
                onText: (text) => {
                    this.input.value = (before ? `${before} ${text}` : text).slice(0, 2000);
                },
                onEnd: (error) => {
                    // a newer listener may have started, or this one was dropped
                    if (this.listener !== listener) return;
                    this.listener = null;
                    this.listening = false;
                    if (error === "not-allowed" || error === "service-not-allowed") this.micError = STR_MIC_BLOCKED;
                    else if (error) this.micError = STR_MIC_FAILED;
                    this.input.focus();
                },
            });
            this.listener = listener;
            this.listening = true;
        } catch (_) {
            this.micError = STR_MIC_FAILED;
        }
    }

    private onSubmit(e: Event) {
        e.preventDefault();
        const text = this.input.value.trim();
        if (!text || this.pending) return;
        this.stopListening();
        stopSpeaking();
        this.micError = "";
        this.input.value = "";
        this.dispatchEvent(new CustomEvent("chat-send", { detail: { text } }));
    }

    private onAttach() {
        this.dispatchEvent(new CustomEvent("chat-attach"));
    }

    render() {
        return html`
            <header>
                <div class="avatar">${sparkle}</div>
                <div class="heading">
                    <h2>${STR_TITLE}</h2>
                    <div class="subtitle">${this.subtitle}</div>
                </div>
                ${canSpeak()
                    ? html`<button type="button" class="speaker ${this.speaking ? "on" : ""}"
                          aria-pressed=${this.speaking ? "true" : "false"}
                          title=${this.speaking ? "Stop reading replies aloud" : "Read replies aloud"}
                          @click=${this.toggleSpeaking}>
                          ${this.speaking ? "🔊 Reading aloud" : "🔈 Read aloud"}
                      </button>`
                    : nothing}
                <button type="button" class="close" ?disabled=${this.closeDisabled}
                    @click=${() => this.dispatchEvent(new CustomEvent("close"))}>
                    ${this.closeLabel}
                </button>
            </header>
            <div class="messages">
                <slot name="messages" @slotchange=${this.onSlotChange}></slot>
            </div>
            <form @submit=${this.onSubmit}>
                <div class="field">
                    <input type="text" dir="auto" maxlength="2000" placeholder=${this.listening ? STR_LISTENING : canListen() ? STR_PLACEHOLDER : STR_PLACEHOLDER_NO_MIC} />
                    ${canListen()
                        ? html`<button type="button" class="clip ${this.listening ? "listening" : ""}"
                              aria-pressed=${this.listening ? "true" : "false"}
                              title=${this.listening ? "Stop listening" : "Speak your message"}
                              @click=${this.toggleListening}>
                              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                                  <path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"
                                      d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
                              </svg>
                          </button>`
                        : nothing}
                    <button type="button" class="clip" title="Add a lesson or worksheet" @click=${this.onAttach}>
                        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                            <path
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                stroke-linecap="round"
                                d="M21 11.5l-8.5 8.5a5 5 0 0 1-7-7l9-9a3.5 3.5 0 0 1 5 5l-9 9a2 2 0 0 1-3-3l8-8"
                            />
                        </svg>
                    </button>
                </div>
                <button class="send" type="submit" ?disabled=${this.pending} title="Send">➤</button>
            </form>
            ${this.micError ? html`<div class="mic-error" role="alert">${this.micError}</div>` : nothing}
        `;
    }
}

/**
 * One chat message. AI messages are pale yellow with the sparkle avatar; the teacher's are blue
 * and on the right. Widgets for the step go in the default slot, under the text.
 */
@customElement("ai-creator-message")
export class AiCreatorMessage extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: flex;
                    gap: 10px;
                    align-items: flex-start;
                }
                :host([sender="user"]) {
                    justify-content: flex-end;
                }
                .avatar {
                    width: 36px;
                    height: 36px;
                    flex: none;
                    border-radius: 10px;
                    background-color: var(--ai-yellow);
                    display: grid;
                    place-items: center;
                }
                .body {
                    display: grid;
                    gap: 12px;
                    max-width: 85%;
                    min-width: 0;
                }
                .bubble {
                    padding: 12px 16px;
                    border-radius: 16px;
                    font-size: 15px;
                    line-height: 1.5;
                    white-space: pre-wrap;
                    overflow-wrap: anywhere;
                }
                :host([sender="ai"]) .bubble {
                    background-color: #fffde6;
                    border: 1px solid #ffe1a7;
                    border-top-left-radius: 4px;
                }
                :host([sender="user"]) .bubble {
                    background-color: var(--ai-link);
                    color: #fff;
                    border-top-right-radius: 4px;
                }
                .typing span {
                    display: inline-block;
                    width: 8px;
                    height: 8px;
                    margin: 0 2px;
                    border-radius: 4px;
                    background-color: #c9a227;
                    animation: blink 1.2s infinite;
                }
                .typing span:nth-child(2) {
                    animation-delay: 0.2s;
                }
                .typing span:nth-child(3) {
                    animation-delay: 0.4s;
                }
                @keyframes blink {
                    0%,
                    80%,
                    100% {
                        opacity: 0.3;
                    }
                    40% {
                        opacity: 1;
                    }
                }
            `,
        ];
    }

    @property({ type: String, reflect: true })
    sender: "ai" | "user" = "ai";

    /** The text; **bold** is shown bold */
    @property({ type: String })
    text: string = "";

    /** Show the typing indicator instead of text */
    @property({ type: Boolean })
    typing: boolean = false;

    render() {
        const bubble = this.typing
            ? html`<div class="bubble typing" aria-label="Typing"><span></span><span></span><span></span></div>`
            : this.text
            ? html`<div class="bubble" dir="auto">${richText(this.text)}</div>`
            : nothing;
        return html`
            ${this.sender === "ai" ? html`<div class="avatar">${sparkle}</div>` : nothing}
            <div class="body">
                ${bubble}
                <slot></slot>
            </div>
        `;
    }
}

/** A date line between messages, for example "FRIDAY 27 NOVEMBER" */
@customElement("ai-creator-divider")
export class AiCreatorDivider extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: flex;
                    align-items: center;
                    gap: 12px;
                    color: #8a93ad;
                    font-size: 11px;
                    font-weight: 600;
                    letter-spacing: 1px;
                }
                :host::before,
                :host::after {
                    content: "";
                    flex: 1;
                    height: 1px;
                    background-color: var(--ai-border);
                }
            `,
        ];
    }

    @property({ type: String })
    label: string = "";

    render() {
        return html`${this.label}`;
    }
}

/** A file the teacher added, as a chip in their bubble; red-tinted with the reason on error */
@customElement("ai-creator-file-chip")
export class AiCreatorFileChip extends LitElement {
    static get styles() {
        return [
            aiCreatorVars,
            css`
                :host {
                    display: inline-flex;
                    align-items: center;
                    gap: 8px;
                    justify-self: end;
                    padding: 8px 14px;
                    border-radius: 12px;
                    background-color: var(--ai-fill);
                    border: 1px solid var(--ai-border-2);
                    font-size: 14px;
                }
                :host([error]) {
                    background-color: #ffeef0;
                    border-color: var(--ai-red);
                }
                .reason {
                    color: var(--ai-red);
                    font-weight: 600;
                    font-size: 12px;
                }
            `,
        ];
    }

    @property({ type: String })
    name: string = "";

    /** Why it failed ("Over 5 MB", "Can't read") */
    @property({ type: String, reflect: true })
    error: string = "";

    render() {
        return html`📄 <span dir="auto">${this.name}</span>
            ${this.error ? html`<span class="reason">${this.error}</span>` : nothing}`;
    }
}
