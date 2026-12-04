import { useCallback, useEffect, useState } from 'react';
import { ControlPanel } from './components/ControlPanel';
import { PreviewStage } from './components/PreviewStage';
import { TopBar } from './components/TopBar';
import { exportWatermarkBlob } from './utils/canvasRenderer';
import {
  DEFAULT_WATERMARK_CONFIG,
  PreviewBackdrop,
  WatermarkConfig,
  buildExportFilename,
  validateWatermarkConfig,
} from './utils/watermarkEngine';

export default function App() {
  const [config, setConfig] = useState<WatermarkConfig>(DEFAULT_WATERMARK_CONFIG);
  const [activePresetId, setActivePresetId] = useState<string>('diagonal-stamp');
  const [backdrop, setBackdrop] = useState<PreviewBackdrop>('checkerboard');
  const [testImageUrl, setTestImageUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number }>({
    width: 720,
    height: 360,
  });
  const [isExporting, setIsExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const validation = validateWatermarkConfig(config);

  const handleConfigChange = useCallback((patch: Partial<WatermarkConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
    setActivePresetId('custom');
  }, []);

  const handleApplyPreset = useCallback((presetId: string) => {
    setActivePresetId(presetId);
    if (presetId === 'diagonal-stamp') {
      setConfig((prev) => ({
        ...prev,
        mode: 'single',
        angle: -24,
        opacity: 0.45,
        fontSize: 48,
        canvasPreset: 'auto',
      }));
    } else if (presetId === 'tiled-grid') {
      setConfig((prev) => ({
        ...prev,
        mode: 'tiled',
        angle: -28,
        opacity: 0.25,
        fontSize: 36,
        spacing: 110,
        canvasPreset: 'square',
      }));
    } else if (presetId === 'minimal-corner') {
      setConfig((prev) => ({
        ...prev,
        mode: 'single',
        angle: 0,
        opacity: 0.65,
        fontSize: 32,
        canvasPreset: 'auto',
      }));
    }
  }, []);

  const handleReset = useCallback(() => {
    setConfig(DEFAULT_WATERMARK_CONFIG);
    setActivePresetId('diagonal-stamp');
    setBackdrop('checkerboard');
    setTestImageUrl(null);
    setExportMessage(null);
  }, []);

  const handleExport = useCallback(async () => {
    if (!validation.valid || isExporting) return;
    setIsExporting(true);
    setExportMessage(null);

    try {
      const { blob, width, height } = await exportWatermarkBlob(config);
      const filename = buildExportFilename(config.text, config.format);
      const url = URL.createObjectURL(blob);

      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);

      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportMessage(`已匯出 ${filename}（${width} × ${height} px）`);
    } catch {
      setExportMessage('匯出失敗，請重試。');
    } finally {
      setIsExporting(false);
    }
  }, [config, isExporting, validation.valid]);

  useEffect(() => {
    if (!exportMessage) return;
    const timer = window.setTimeout(() => setExportMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [exportMessage]);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F6F7F9] text-slate-900">
      <TopBar
        activePresetId={activePresetId}
        onApplyPreset={handleApplyPreset}
        format={config.format}
        canExport={validation.valid}
        isExporting={isExporting}
        onExport={handleExport}
      />

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <ControlPanel
          config={config}
          activePresetId={activePresetId}
          validationError={validation.error}
          onChange={handleConfigChange}
          onApplyPreset={handleApplyPreset}
        />

        <PreviewStage
          config={config}
          dimensions={dimensions}
          backdrop={backdrop}
          testImageUrl={testImageUrl}
          exportMessage={exportMessage}
          onBackdropChange={setBackdrop}
          onUploadTestImage={setTestImageUrl}
          onDimensionsChange={setDimensions}
          onReset={handleReset}
        />
      </div>
    </div>
  );
}
