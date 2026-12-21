import io
import os
import unittest
from unittest.mock import patch

import librosa
import numpy as np

import app


class AnalyzerTests(unittest.TestCase):
    def test_click_tracks(self):
        sr, hop = 11025, 512
        for target in (94, 105, 110, 115, 120, 123.4, 127, 130, 140, 150, 158):
            with self.subTest(bpm=target):
                signal = librosa.clicks(times=np.arange(.2, 30, 60 / target), sr=sr)
                env = librosa.onset.onset_strength(y=signal, sr=sr, hop_length=hop)
                tempo, beats = librosa.beat.beat_track(onset_envelope=env, sr=sr, hop_length=hop)
                value = app.refine_tempo(np.asarray(tempo).item(), beats, sr, hop)
                self.assertAlmostEqual(value, target, delta=.25)

    def test_fallback(self):
        for beats in ([], [1, 12], np.arange(40)*22, np.cumsum([10]*20+[12]*20)):
            self.assertEqual(app.refine_tempo(117, beats, 11025, 512), 117)

    def test_privacy(self):
        client = app.app.test_client()
        def upload(path):
            return client.post(path, data={'file': (io.BytesIO(b'a'*2048), 'song.wav')})
        with patch.object(app, 'produce_upload_result') as publish, \
             patch.object(app, 'convert_upload') as convert, \
             patch.object(app, 'analyze_file', return_value={}) as analyze, \
             patch.object(app, 'describe', return_value='ok'):
            self.assertEqual(upload('/upload').status_code, 400)
            result = upload('/upload-private')
            self.assertTrue(result.json['private'])
            self.assertEqual(result.headers['Cache-Control'], 'no-store')
            self.assertNotIn('audio_url', result.json)
            self.assertFalse(os.path.exists(os.path.dirname(convert.call_args.args[0])))
            analyze.side_effect = ValueError('bad input')
            self.assertEqual(upload('/upload-private').status_code, 400)
            self.assertFalse(os.path.exists(os.path.dirname(convert.call_args.args[0])))
            publish.assert_not_called()

    def test_private_audio_end_to_end(self):
        import soundfile as sf
        sr = 22050
        time = np.arange(sr * 24) / sr
        signal = librosa.clicks(times=np.arange(.1, 24, 60 / 123.4), sr=sr, length=len(time))
        for freq in (220, 330, 440):
            signal += .04 * np.sin(2 * np.pi * freq * time)
        stream = io.BytesIO()
        sf.write(stream, signal, sr, format='WAV')
        stream.seek(0)
        with patch.object(app, 'produce_upload_result') as publish:
            result = app.app.test_client().post('/upload-private', data={'file': (stream, 'track.audio')})
            publish.assert_not_called()
        self.assertEqual(result.status_code, 200)
        self.assertTrue(result.json['tempo_refined'])
        self.assertAlmostEqual(result.json['bpm_precise'], 123.4, delta=.2)
        self.assertTrue(result.json['chords'])

    def test_public_requires_opt_in(self):
        with patch.object(app, 'produce_upload_result', return_value={'success': True}) as publish:
            response = app.app.test_client().post('/upload', data={
                'file': (io.BytesIO(b'a' * 2048), 'song.wav'), 'publish': 'yes'})
            self.assertEqual(response.status_code, 200)
            publish.assert_called_once()
