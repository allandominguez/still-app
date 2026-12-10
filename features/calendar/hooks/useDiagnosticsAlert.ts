import * as Sharing from 'expo-sharing'
import { Alert } from 'react-native'
import { getTraceLogUri } from '../../../lib/logging/trace'
import { GenerateColoursResult, useGenerateColours } from './useGenerateColours'

function describeResult({ filled, failed }: GenerateColoursResult) {
  if (filled === 0 && failed === 0) {
    return { title: 'Nothing to do', message: 'Every photo already has a colour.' }
  }

  const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
  const filledText = `${days(filled)} filled.`
  const failedText = failed > 0 ? ` ${days(failed)} could not be read; run it again to retry.` : ''
  return { title: 'Colours generated', message: filledText + failedText }
}

// The hidden diagnostics alert: share the local log, or backfill colours for photos saved before
// colours were extracted. `onDayFilled` lets the calendar refresh as each colour is saved.
export function useDiagnosticsAlert(onDayFilled: () => void) {
  const { generateColours } = useGenerateColours(onDayFilled)

  const shareLogs = async () => {
    const uri = getTraceLogUri()
    if (!uri) return
    await Sharing.shareAsync(uri)
  }

  const runGenerateColours = async () => {
    try {
      const result = await generateColours()
      if (!result) {
        Alert.alert('Already running', 'Colours are already being generated.')
        return
      }
      const { title, message } = describeResult(result)
      Alert.alert(title, message)
    } catch {
      Alert.alert(
        'Could not generate colours',
        'Something went wrong reading your photos. Try again.',
      )
    }
  }

  const open = () => {
    Alert.alert(
      'Diagnostics',
      'Share this device’s diagnostic log, or generate colours for photos saved before they were extracted.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Share logs', onPress: shareLogs },
        { text: 'Generate colours', onPress: runGenerateColours },
      ],
    )
  }

  return { open }
}
