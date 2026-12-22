// AI and assistant tab: connection and models, suggestions, the assistant and everything it may do.
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { flxQueryKey, useFlxMutation, useFlxQuery, useGraphQL } from '@fluxwp/graphql/react';
import { FlxChatAiTest, FlxChatGroups } from '@fluxwp/graphql/operations';
import type { FlxChatGroupsQuery } from '@fluxwp/graphql/types';
import { Check, Select } from '@fluxwp/ui';
import { Button, Input, SelectField, SelectOption } from '@fluxwp/ui/reui';
import { Block, errorText, Field, Note, payloadError, useAdminUrl, type Notice } from '../common';
import { Area, Model, Num, Pick, Text, Tick, Ticks, useForm } from './form';

export function AiTab({ refreshGroups }: { refreshGroups: boolean }) {
  const f = useForm();
  const { t, ctx, num } = f;
  const admin = useAdminUrl();
  const sections: [string, string][] = [
    ['ai-connection', t('AI connection')],
    ['ai-suggestions', t('Reply suggestions')],
    ['ai-assistant', t('Donation assistant (automatic replies)')],
    ['ai-payment', t('Payment details')],
    ['ai-messages', t('Messages')],
    ['ai-thinking', t('Thinking and tool steps')],
    ['ai-handoff', t('Handoff and instructions')],
    ['ai-memory', t('Contact memory and background jobs')],
    ['ai-voice', t('Voice message')],
    ['ai-images', t('Images')],
    ['ai-behalf', t('Donation on behalf of someone')],
    ['ai-reminders', t('Reminders')],
    ['ai-staff', t('Staff (Flux Roles)')],
    ['ai-verify', t('Code verification for record lookups')],
    ['ai-content', t('Site content')],
    ['ai-group', t('Team group')],
    ['ai-groups', t('Assistant in groups')],
  ];
  const types = f.get('botTypes').map(String);
  const siteTypes = f.get('botSiteTypes');
  const searched = siteTypes.length ? siteTypes : ctx.postTypes.filter((p) => p.auto).map((p) => p.name);
  const thinking = f.get('botThink');
  return (
    <>
      <nav className="flxca-chips" aria-label={t('AI and assistant')}>
        {sections.map(([id, label]) => (
          <Button key={id} type="button" size="xs" variant="outline" onClick={() => document.getElementById(id)?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>
            {label}
          </Button>
        ))}
      </nav>
      {!ctx.aiReady && <Note kind="warning">{t('Enter an AI key and model first so the assistant can work.')}</Note>}
      {ctx.aiProblem && <Note kind="warning">{t('The assistant will not reply right now: ')}{ctx.aiProblem}</Note>}

      <Block id="ai-connection" title={t('AI connection')} lead={ctx.aiOn ? <>{t('Keys, prompt caching, spending limits and usage logs come from the Flux AI & MCP plugin; all of the Call Center\'s AI requests go through it. Model choices stay here; if a field is empty, the model chosen for this plugin in Flux AI (or the default) is used.')} <a href={admin('flx-ai-settings')}>{t('Open Flux AI settings')}</a></> : undefined}>
        {!ctx.aiOn && <Note kind="warning">{t('AI needs the Flux AI & MCP plugin. Install and activate it, then enter the OpenRouter and/or Anthropic key in Flux AI & MCP › Settings. Until then suggestions, the assistant, receipt reading, voice messages and summaries are off.')}</Note>}
        <Num k="aiTemperature" min={0} max={1} step={0.1} label={t('Creativity (0–1)')} note={t('Lower values give more consistent replies, higher values freer ones. 0.4 recommended.')} />
        <div className="flxca-grid">
          <Model k="aiModel" label={t('Model (for suggestions)')} />
          <Model k="aiModelBot" tools label={t('Assistant model (optional)')} empty={t('Model above')} fallback={f.get('aiModel')} note={t('Only models that support tools are listed.')} />
          <Model k="aiModelVision" vision label={t('Receipt reading model (optional)')} empty={t('Assistant model')} fallback={f.get('aiModelBot') || f.get('aiModel')} note={t('If the selected model cannot read images, a cheap vision model is used automatically.')} />
        </div>
        <AiTest />
        {ctx.aiUsageMonth && <p className="flxca-small">{t('This month (%1$s): %2$s requests, %3$s tokens, about $%4$s.', ctx.aiUsageMonth, num(ctx.aiUsageCalls), num(ctx.aiUsageTokens), num(ctx.aiUsageCost, 4, 4))}</p>}
      </Block>

      <Block id="ai-suggestions" title={t('Reply suggestions')} lead={t('Above the message box, the next message is suggested from the conversation. The agent clicks "Send" or takes it into the box with "Edit". A suggestion is never sent on its own.')}>
        <div className="flxca-stack"><Tick k="aiAutoSuggest">{t('Prepare a suggestion automatically when the last message came from the person (if off, ask with the ✨ button)')}</Tick></div>
        <Area k="aiInstructions" rows={6} label={t('Organization info and tone')} ph={t('E.g. Our association plants saplings in Istanbul. Planting is done every year between November and March. The certificate is sent on WhatsApp after the donation. Use a warm but formal tone.')} note={t('Suggestions and the assistant use this. Donation types, prices, bank details and quick replies are added automatically.')} />
        {ctx.aiProviders.length > 1 && <Pick k="aiProvider" label={t('Suggestion provider')} options={ctx.aiProviders.map((p) => [p.value, p.label])} />}
      </Block>

      <Block id="ai-assistant" title={t('Donation assistant (automatic replies)')} lead={t('When on, the assistant replies itself: it greets, asks the name to address them, sends donation options and prices, optionally collects email and "in whose name", and asks for confirmation after each change. After confirmation it opens an "awaiting payment" record in Flux Donate and sends the donation link, recipient, IBAN and reference as separate messages. If the topic leaves donations, it hands the chat to the team.')}>
        {!ctx.donateOn && <Note kind="warning">{t('The Flux Donate plugin is not active; the assistant cannot create donation records.')}</Note>}
        <p><Button asChild variant="outline"><a href={admin('flx-chat-asistan')}>{t('Instructions, documents, AI chats and test chat')} →</a></Button></p>
        <div className="flxca-stack"><Tick k="botEnabled" strong>{t('Turn on the donation assistant (untick to turn it off everywhere)')}</Tick></div>
        <fieldset className="flxca-ticks">
          <legend>{t('Which chats should it reply to')}</legend>
          <div>
            {([['all', t('In all chats (recommended)')], ['unassigned', t('In chats not assigned to an agent')], ['away', t('Only outside working hours')]] as const).map(([v, label]) => (
              <Check key={v} radio name="flxca-bot-scope" checked={f.get('botScope') === v} onChange={() => f.set('botScope', v)}>
                {label}
              </Check>
            ))}
          </div>
          <small>{t('When an agent writes in a chat (from the panel or the phone), the assistant stays quiet there for the time below. Use the assistant button in the chat header to turn it on or off per chat.')}</small>
        </fieldset>
        <div className="flxca-stack"><Tick k="botTestOnly">{t('Test mode: reply only to the numbers below')}</Tick></div>
        <Area k="botTestNumbers" rows={2} label={t('Test numbers')} note={t('Separate with commas or new lines. Not used when test mode is off.')} ph="905321234567, 905551112233" />
        <div className="flxca-grid is-3">
          <Num k="botPauseMinutes" min={1} max={43200} label={t('Quiet after an agent writes (minutes)')} note={t('Every agent message restarts the time. When it ends the assistant answers again, including a message left unanswered.')} />
          <Num k="botPauseHours" min={1} max={720} label={t('Quiet after a handoff (hours)')} />
          <Num k="botDailyLimit" min={5} max={500} label={t('Daily reply limit per chat')} />
          <Num k="botStaffDailyLimit" min={5} max={2000} label={t('Daily reply limit for staff')} />
          <Text k="botPresets" label={t('Quantities in the price list')} ph="1, 3, 5, 10" />
          <Num k="botContextHours" min={1} max={168} label={t('Conversation history (hours)')} note={t('Before replying, the assistant reads all messages from this period.')} />
        </div>
        {ctx.donationTypes.length > 0 && <Ticks label={t('Donation types the assistant offers')} note={t('If none is selected, all open types are offered. When a new type is opened in Flux Donate, the assistant knows it too.')} options={ctx.donationTypes} selected={types} onChange={(v) => f.set('botTypes', v.map(Number))} />}
        <div className="flxca-stack"><Tick k="botReceiptAi">{t('Receipt pre-check: when the contact sends a receipt, AI compares the amount, recipient and IBAN with the donation, tells the contact the result, attaches the file to the donation record and hands the chat to the team for final approval (does not mark it paid)')}</Tick></div>
        <Text k="botPriceFooter" label={t('Last line of the price list')} ph={t('Just write which one and how many you would like.')} />
        {ctx.pricePreview && (
          <details className="flxca-details">
            <summary>{t('Price list preview')}</summary>
            <pre className="flxca-pre">{ctx.pricePreview}</pre>
          </details>
        )}
      </Block>

      <Block id="ai-payment" title={t('Payment details')} lead={t('If the recipient and IBAN are empty, those in WooCommerce › Payments › Bank transfer are used (the account shown on orders). Fill them in only if the assistant should use a different account.')}>
        <div className="flxca-grid">
          <Text k="bankHolder" label={t('Recipient name')} ph={f.ctx.defaults.bankHolder} />
          <Text k="bankIban" label="IBAN" ph={f.ctx.defaults.bankIban || 'TR00 0000 0000 0000 0000 0000 00'} />
          <Text k="bankDesc" label={t('Transfer description')} note={t('Variables: {type}, {name}, {amount}, {quantity}')} ph="{type} {name}" />
          <Text k="donateUrl" type="url" label={t('Donation page URL')} note={t('The selected type and quantity are added to the link (?flxb_opt=…&flxb_qty=…).')} ph={f.ctx.defaults.donateUrl} />
        </div>
        <div className="flxca-stack">
          <Tick k="payBankWithCard">{t('Also send the bank transfer details (recipient, IBAN, description) under a card payment link')}</Tick>
          <Tick k="staffOwnIban">{t('In donations a staff member opens, send the staff member their own IBAN (Users › Roles and access › People)')}</Tick>
          <Tick k="staffIbanDonor">{t('Use the staff member\'s IBAN also when the payment details go straight to the donor (off: the organization\'s IBAN)')}</Tick>
          <Tick k="staffCashTrust">{t('When a staff member reports a cash payment over WhatsApp, mark it paid at once (off: the team confirms it)')}</Tick>
        </div>
        <Pick k="staffDisappearing" label={t('Disappearing messages in staff chats')} note={t('Only in one-to-one chats with staff numbers; donor, partner and group chats are not touched. Messages stay in the panel and disappear only from the WhatsApp app. If a staff member turns it off, it is turned back on. Works with Flux WhatsApp API 0.2.0+ and GOWA (wa-bridge 0.6.0+); Evolution API and OpenWA have no such setting for one-to-one chats.')} options={[['0', t('Off')], ['86400', t('24 hours')], ['604800', t('7 days')]]} />
        <Num k="staffNewNumbers" min={0} max={1000} label={t('New numbers per staff member per day')} note={t('Payment and proxy messages go to at most this many new donor numbers a day per staff member; after that they come to the staff member instead. Numbers not on WhatsApp never get messages. 0 = no limit.')} />
        <div className="flxca-stack"><Tick k="staffInstRemind">{t('Every morning, send each staff member their installments that are due or late')}</Tick></div>
        <Text k="staffInstTime" type="time" label={t('Installment reminder time')} />
      </Block>

      <Block id="ai-messages" title={t('Messages')}>
        <Text k="botAfterPayment" label={t('Message after the payment details')} ph={t('After paying, you can send the receipt here. Thank you so much for your support 🤲')} />
        <Area k="botCancelText" rows={3} label={t('Donation cancellation question')} note={t('The assistant cancels only unpaid donations, with the person\'s confirmation. Empty = default text. Variables: {bagis}, {tutar}.')} ph={f.ctx.defaults.cancelText} />
        <Text k="botLimitText" label={t('Message sent when the daily limit is reached')} note={t('Sent once when a chat reaches the day\'s reply limit; the chat is handed to the team. Reset it from the chat\'s ⋮ menu › Assistant usage.')} ph={t('We\'ve received your message and will get back to you as soon as possible 🌱')} />
        <Text k="botHandoffText" label={t('Message sent when handing over to the team')} ph={t('I\'m passing you to a colleague from our team, they will get back to you here shortly 🌱')} />
        <Text k="botFallbackText" label={t('Message sent when the assistant cannot answer')} note={t('If the AI fails, the time limit is hit or the queue gets too long, this message is sent and the chat is handed to the team; the person is never left without an answer.')} ph={t('We are sorry to keep you waiting. We will get back to you as soon as possible. Thank you for your understanding.')} />
        <div className="flxca-grid">
          <Num k="botFallbackWait" min={0} max={45} label={t('Minimum wait before the holding message (s)')} note={t('The holding message is not sent until this many seconds after the person\'s message; meanwhile the assistant retries.')} />
          <Num k="botTimeBudget" min={20} max={110} label={t('Longest time for one answer (s)')} note={t('Hostinger can cut requests at ~60 s; 50 is recommended.')} />
        </div>
      </Block>

      <Block id="ai-thinking" title={t('Thinking and tool steps')}>
        <div className="flxca-grid is-3">
          {thinking.map((r) => (
            <Field key={r.role} label={t('Thinking: %s', r.label)}>
              {(id) => (
                <SelectField id={id} value={r.level} onValueChange={(level) => f.set('botThink', thinking.map((x) => (x.role === r.role ? { ...x, level } : x)))}>
                  {ctx.thinkingLevels.map((l) => <SelectOption key={l.value} value={l.value}>{l.label}</SelectOption>)}
                </SelectField>
              )}
            </Field>
          ))}
        </div>
        <Num k="botMaxSteps" min={5} max={100} label={t('Safety cap for steps in one answer')} note={t('The time limit above decides how far the assistant goes; this cap only stops runaway loops. If time runs out after tools have run, the person gets "I\'m continuing" and the work finishes in the background.')} />
        <Area k="botPersonRules" rows={3} label={t('Per-person rules')} note={t('One person per line: number, thinking level (role / off / low / medium / high) and optionally "trace". With trace, after every assistant turn a separate WhatsApp message shows the thinking summary and each tool call with its input and result. The assistant does not see these messages; they stay in the chat history and every turn\'s trace is kept under Assistant › Background.')} ph="905321234567, medium, trace" />
        <div className="flxca-stack"><Tick k="botReactionConfirm">{t('A 👍 / ✅ reaction on the assistant\'s question counts as yes, 👎 / ❌ as no')}</Tick></div>
      </Block>

      <Block id="ai-handoff" title={t('Handoff and instructions')}>
        <Area k="botNotifyNumbers" rows={2} label={t('Numbers notified on handoff')} note={t('When the assistant hands a chat over to the team, a WhatsApp message is sent to these numbers from the same line: the contact\'s name, phone, reason, last messages and panel link. Separate with commas or new lines. The assistant does not talk to these numbers.')} ph="905321234567, 905551112233" />
        <Area k="botHandoffWords" rows={2} label={t('Agent request phrases')} note={t('When the contact writes one of these, the assistant immediately sends the hand-off message above and turns off in that chat. If left empty, the example list is used.')} ph={f.ctx.defaults.handoffWords} />
        <Area k="botLangCurrency" rows={2} label={t('Default currency by language')} note={t('The assistant gives prices in this currency without asking, and in other languages adds one line offering the other currencies. One "language=CODE" per line (* = all other languages). If left empty: Turkish → TRY; other languages → the site currency if it is not TRY, otherwise USD. Only currencies the donation types are priced in are used.')} ph="tr=TRY, en=USD, *=USD" />
        <Area k="botInstructions" rows={4} label={t('Extra instructions for the assistant')} ph={t('E.g. Saplings are planted in Kocaeli. Certificates are sent once the donation is confirmed.')} />
        <Text k="botOptoutText" label={t('Last message when a contact opts out')} note={t('If someone writes something like "don\'t message me", the assistant sends this message and blocklists them. A blocklisted person gets no WhatsApp, email or SMS; manage the list under Chats › ☰ › Blocklist.')} ph={t('Understood, you will not receive any more messages from us. Have a nice day.')} />
      </Block>

      <Block id="ai-memory" title={t('Contact memory and background jobs')}>
        <div className="flxca-stack"><Tick k="memEnabled">{t('Contact memory: the assistant remembers lasting details (form of address, relatives\' names, numbers, preferences); expired chats are summarized')}</Tick></div>
        <div className="flxca-grid is-3">
          <Num k="memAfterHours" min={1} max={168} label={t('Summarize a chat after it has been quiet for (hours)')} />
          <Num k="workersMax" min={1} max={30} label={t('Maximum jobs at the same time')} note={t('How many people can be answered at the same time. Assistant replies always come first; summaries do not start while someone is being answered or waiting. Each job uses one PHP worker: on shared hosting, stay under half of the total worker limit of your sites (e.g. 20-30 of 60 workers).')} />
          <Num k="workersReserved" min={0} max={30} label={t('Workers reserved for replies')} note={t('This many workers never take summaries or reminders.')} />
        </div>
        <fieldset className="flxca-ticks">
          <legend>{t('Summary hours')}</legend>
          <div className="is-row">
            <Input type="time" aria-label={t('Summary hours') + ' ' + t('Start')} value={f.get('memWindowFrom')} onChange={(e) => f.set('memWindowFrom', e.target.value)} />
            <span>–</span>
            <Input type="time" aria-label={t('Summary hours') + ' ' + t('End')} value={f.get('memWindowTo')} onChange={(e) => f.set('memWindowTo', e.target.value)} />
          </div>
          <small>{t('Summaries run only between these hours (except a manual "Summarize now"). If both are the same, any time.')}</small>
        </fieldset>
        <div className="flxca-stack">
          <Tick k="presenceOn" note={t('Every typing event is a separate request to the site. Turn it off on busy shared hosting, then save the connection again so WhatsApp stops sending it.')}>{t('Show "typing…" in the panel')}</Tick>
          <Tick k="syncGapOn" note={t('Every few minutes the latest messages are fetched from WhatsApp once; any the site missed while busy are added and answered.')}>{t('Recover missed messages')}</Tick>
        </div>
      </Block>

      <Block id="ai-voice" title={t('Voice message')}>
        <div className="flxca-stack">
          <Tick k="botReactions">{t('Let the assistant react to messages with an emoji (👍 for "okay", 🤲 for thanks and prayers); once goodbyes are said it reacts instead of writing another farewell')}</Tick>
          <Tick k="botVoice">{t('When someone sends a voice message, the assistant turns it into text and replies (the text also appears in the panel as a system line)')}</Tick>
        </div>
        <div className="flxca-grid">
          <Num k="botVoiceMax" min={10} max={300} label={t('Longest voice message (sec)')} note={t('Longer voice messages are not listened to. From staff, a fixed warning is sent and the assistant is not called; from others the assistant says "the voice message was too long for us to listen to".')} />
          <Model k="aiModelAudio" label={t('Voice message model (optional)')} empty={t('Cheap audio model (Gemini Flash Lite)')} note={t('Must be an OpenRouter model that accepts audio (Claude does not). An OpenRouter key is required.')} />
        </div>
      </Block>

      <Block id="ai-images" title={t('Images')}>
        <div className="flxca-stack"><Tick k="botWidgets">{t('Let the assistant draw an image when useful (table, report, diagram); it goes to WhatsApp as a picture, the text is sent separately')}</Tick></div>
        <p className="flxca-small">
          {!ctx.imagesPlugin ? t('Works once Flux AI 0.2.0 or later is installed.') : ctx.imagesOn || !f.get('botWidgets') ? t('The Flux AI image renderer is used (Flux AI & MCP › Settings › Images).') : t('No image renderer on the server: enter a Gotenberg address in Flux AI & MCP › Settings › Images or install Imagick (SVG). Until then the assistant does not draw images.')}
        </p>
      </Block>

      <Block id="ai-behalf" title={t('Donation on behalf of someone')}>
        <div className="flxca-stack"><Tick k="benefCertNotify">{t('If the donation is in someone else\'s name and their number was given (contact card or typed number), also send the certificate to that number on WhatsApp once the payment is approved')}</Tick></div>
        <Text k="benefCertText" label={t('Message sent before the certificate')} note={t('Then the WhatsApp certificate message from Flux Certificates is sent. Variables: {ad}, {bagisci}, {bagis}, {brand}.')} ph={f.ctx.defaults.benefCertText} />
      </Block>

      <Block id="ai-reminders" title={t('Reminders')}>
        <div className="flxca-stack"><Tick k="remEnabled">{t('If a person asks, the assistant sets up a reminder (e.g. "remind me of sapling planting every month", "send me your latest projects every month", "ask me for a sapling every month"); when it is due, the assistant writes and sends the message')}</Tick></div>
        <div className="flxca-grid">
          <Text k="remTime" type="time" label={t('When no time is given')} />
          <Num k="remMax" min={1} max={50} label={t('At most per person')} />
        </div>
      </Block>

      <Block id="ai-staff" title={t('Staff (Flux Roles)')}>
        {!ctx.rolesOn && <Note>{t('Works once Flux Roles 1.1.0 is installed: users whose number is set in Profile › WhatsApp number get extra assistant tools based on their permissions.')}</Note>}
        <div className="flxca-stack"><Tick k="staffOn">{t('Give staff numbers extra assistant tools by permission (donation on behalf of someone with payment link, my donors, general report)')}</Tick></div>
        <div className="flxca-grid">
          <Pick k="donorMsgsTo" label={t('Messages meant for the donor (payment, notices, video)')} note={t('Staff: payment messages, record notices and videos go to the staff member who referred the donation, with the donor\'s name on top. The assistant is not told about this setting.')} options={[['staff', t('Send to the staff member')], ['donor', t('Send to the donor')]]} />
          <Text k="donorMsgsPhone" type="tel" label={t('Number for records without a staff member')} note={t('Used when the donation has no referring staff member. Empty: such messages are held and written to the record history.')} ph="+90 5xx xxx xx xx" />
        </div>
        <div className="flxca-stack">
          <Tick k="refMsgs" note={t('Off by default. Reference contacts are the people added as "reference" to a record (name and number). The copy starts with the donor\'s name and the record number. The proxy question is never sent to them.')}>{t('Also send a copy of the messages meant for the donor (payment, notices, video) to the reference contacts of the record')}</Tick>
          <Tick k="refNotify">{t('Notify staff on WhatsApp when a donation they referred is paid or cancelled')}</Tick>
        </div>
        <Text k="staffDonorText" label={t('First message to the donor for a donation opened by staff')} note={t('The payment link and bank details follow. Variables: {ad}, {adsoyad}, {personel}, {bagis}.')} ph={t('Hello {ad} 🌱 Your {bagis} donation request via {personel} has been received. You can pay with the details below.')} />
        <div className="flxca-stack"><Tick k="refCertNotify">{t('When a donation referred by a staff member is paid and its certificates are made, send them to the staff member on WhatsApp too (just like the donor)')}</Tick></div>
        <Text k="refCertText" label={t('Message sent to the staff member before the certificate')} note={t('Variables: {ad}, {bagisci}, {bagis}, {no}, {brand}.')} ph={f.ctx.defaults.refCertText} />
        <Num k="staffCertMax" min={0} max={20} label={t('How many times staff can resend a donation\'s certificate')} note={t('The assistant lists the recipients and asks for confirmation before sending. 0: off.')} />
        <div className="flxca-stack"><Tick k="staffQueryOn">{t('Staff can query records and get reports (text, Excel, CSV) from the assistant; the rows never go to the AI, only counts and a few preview lines')}</Tick></div>
        <div className="flxca-grid">
          <Num k="staffQueryPreview" min={0} max={10} label={t('Preview rows the AI sees')} note={t('Phone numbers are masked. Full lists are filled in by the server and sent as a report.')} />
          <Num k="staffQueryMax" min={100} max={20000} step={100} label={t('Most rows in one query')} note={t('Staff see only donations they referred; managers with the report permission see all.')} />
        </div>
      </Block>

      <Block id="ai-verify" title={t('Code verification for record lookups')}>
        <div className="flxca-stack"><Tick k="emailVerify">{t('When a person asks for their records and their number is hidden (or they donated with another number/e-mail), send a code to the number or e-mail they give; once verified, its records are shown too')}</Tick></div>
        <div className="flxca-grid is-3">
          <Num k="verifyTtl" min={1} max={30} label={t('Code validity (min)')} />
          <Num k="verifyMaxFails" min={1} max={10} label={t('Maximum failed attempts')} note={t('Codes that could not be sent, wrong codes and expired codes count. At the limit the person gets the message below and the team is notified; the assistant keeps answering other questions but shares no record details for 24 hours.')} />
          <Pick k="verifyPhoneChannel" label={t('Code to phone')} note={t('SMS is used if Flux Mail has an SMS connection (e.g. Netgsm).')} options={[['auto', t('WhatsApp, SMS if it fails')], ['whatsapp', t('WhatsApp only')], ['sms', t('SMS only')]]} />
        </div>
        <Text k="verifyFailText" label={t('Message when verification fails')} ph={f.ctx.defaults.verifyFailText} />
        <Area k="verifyMsg" rows={3} label={t('WhatsApp/SMS code message')} note={t('Default text if empty. Variables: {kod}, {dk}, {marka}. The e-mail text is edited in Flux Mail › E-mail templates.')} ph={f.ctx.defaults.verifyMsg} />
      </Block>

      <Block id="ai-content" title={t('Site content')}>
        <div className="flxca-stack"><Tick k="botSiteSearch">{t('Let the assistant search published site content (e.g. "do you have a post about tree planting")')}</Tick></div>
        <Ticks label={t('Content types to search')} note={t('Only published content without a password is returned. Drafts, private and password-protected content are never shown.')} options={ctx.postTypes.map((p) => ({ value: p.name, label: p.label }))} selected={searched} onChange={(v) => f.set('botSiteTypes', v)} />
        <Text k="botSiteExclude" label={t('Categories and tags never to share')} note={t('Name or slug, comma separated. To hide a single item, tick "Do not let the assistant share this content" on its edit screen.')} ph={t('e.g. corporate-offers, internal-notice')} />
      </Block>

      <Groups fresh={refreshGroups} />
    </>
  );
}

function AiTest() {
  const { t } = useForm();
  const [out, setOut] = useState<Notice | null>(null);
  const test = useFlxMutation(FlxChatAiTest, {
    onMutate: () => setOut(null),
    onSuccess: ({ flxChatAiTest: r }) => {
      const problem = payloadError(r, t);
      setOut(problem || !r ? { kind: 'destructive', text: t('Error:') + ' ' + problem } : { kind: 'success', text: t('Working ✓ (%2$s ms): %1$s', r.text ?? '', r.ms ?? 0) });
    },
    onError: (e) => setOut({ kind: 'destructive', text: t('Error:') + ' ' + errorText(e, t) }),
  });
  return (
    <div className="flxca-row" aria-live="polite">
      <Button type="button" variant="outline" disabled={test.isPending} onClick={() => test.mutate({ input: {} })}>
        {test.isPending ? t('Asking the AI…') : t('Test connection')}
      </Button>
      {out && <Note kind={out.kind}>{out.text}</Note>}
    </div>
  );
}

function Groups({ fresh }: { fresh: boolean }) {
  const f = useForm();
  const { t, ctx } = f;
  const { client, scope } = useGraphQL();
  const qc = useQueryClient();
  const q = useFlxQuery(FlxChatGroups, fresh ? { refresh: true } : {}, { staleTime: 600_000 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const refresh = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await client.request(FlxChatGroups, { refresh: true });
      qc.setQueryData<FlxChatGroupsQuery>(flxQueryKey(scope, FlxChatGroups, fresh ? { refresh: true } : {}), r);
    } catch (e) {
      setError(errorText(e, t));
    }
    setBusy(false);
  };
  const groups = q.data?.flxChatGroups ?? [];
  const team = f.get('mirrorGroup');
  const chosen = f.get('botGroups');
  const list = [...groups, ...chosen.filter((c) => !groups.some((g) => g.id === c.id)).map((c) => ({ id: c.id, name: c.id }))].filter((g) => g.id !== team);
  const teams = [{ value: '', label: t('— Not selected —') }, ...groups.map((g) => ({ value: g.id, label: g.name })), ...(team && !groups.some((g) => g.id === team) ? [{ value: team, label: team }] : [])];
  const setGroup = (id: string, change: { level?: string; trigger?: string }) => {
    const old = chosen.find((c) => c.id === id) ?? { id, level: '', trigger: 'mention' };
    f.set('botGroups', [...chosen.filter((c) => c.id !== id), { ...old, ...change }]);
  };
  const reload = (
    <Button type="button" variant="link" size="sm" disabled={busy || q.isFetching} onClick={() => void refresh()}>
      {t('refresh the list')}
    </Button>
  );
  return (
    <>
      <Block id="ai-group" title={t('Team group')}>
        <Field label={t('WhatsApp group')} note={<>{t('Groups the line is a member of. If a group you just created is missing,')} {reload}</>}>
          {(id) => <Select id={id} className="flxca-select" value={team} options={teams} placeholder={t('— Not selected —')} onChange={(v) => f.set('mirrorGroup', v)} />}
        </Field>
        {(error || q.isError) && <Note kind="destructive">{t('Error:')} {error || errorText(q.error, t)}</Note>}
        <div className="flxca-stack">
          <Tick k="mirrorEnabled">{t('Post incoming messages and replies (assistant, team, automatic) to this group')}</Tick>
          <Tick k="notifyToGroup">{t('Send handoff notifications to this group instead of each number; the numbers above are mentioned in the message')}</Tick>
        </div>
        {ctx.mirrorError && <Note kind="warning">{t('Last post to the group failed: ')}{ctx.mirrorError}</Note>}
      </Block>
      <Block id="ai-groups" title={t('Assistant in groups')} lead={t('The assistant answers staff in the groups you choose. It replies only to numbers recognised as staff, and each person\'s own role permissions still apply. Group chatter is not read; only messages that mention the line, start with "assistant" or reply to the assistant are answered.')}>
        {!list.length && !q.isLoading && <p className="flxca-small">{t('The line is not in any group yet. Add the line\'s number to a WhatsApp group, then refresh the list.')} {reload}</p>}
        {list.length > 0 && (
          <>
            <div className="flxca-groups">
              {list.map((g) => {
                const c = chosen.find((x) => x.id === g.id);
                return (
                  <div key={g.id}>
                    <span>{g.name}</span>
                    <SelectField value={c?.level ?? ''} aria-label={g.name + ': ' + t('Permission')} onValueChange={(level) => setGroup(g.id, { level })}>
                      <SelectOption value="">{t('Off')}</SelectOption>
                      <SelectOption value="read">{t('Queries and reports only')}</SelectOption>
                      <SelectOption value="full">{t('Full staff permissions')}</SelectOption>
                    </SelectField>
                    <SelectField value={c?.trigger ?? 'mention'} disabled={!c?.level} aria-label={g.name + ': ' + t('When to reply')} onValueChange={(trigger) => setGroup(g.id, { trigger })}>
                      <SelectOption value="mention">{t('When asked (mention, "assistant", reply)')}</SelectOption>
                      <SelectOption value="all">{t('Every staff message')}</SelectOption>
                    </SelectField>
                  </div>
                );
              })}
            </div>
            <p className="flxca-small">{t('The team group above is not listed here. "Queries and reports only" never opens, cancels or changes records in the group.')}</p>
          </>
        )}
      </Block>
    </>
  );
}
