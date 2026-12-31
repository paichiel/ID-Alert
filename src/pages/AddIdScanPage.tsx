import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Briefcase,
  Camera,
  Car,
  ChevronLeft,
  Globe,
  GraduationCap,
  HeartPulse,
  IdCard as IdCardIcon,
  Image as ImageIcon,
  Landmark,
  Plane,
  ShieldCheck,
  Vote,
  Zap,
  ZapOff,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/IdStoreContext';
import { ROUTES } from '../app/routePaths';
import {
  Button,
  CollapsingHeader,
  GroupedList,
  GroupedRow,
  TextField,
} from '../components';
import { IOS_SPRING, triggerHaptic } from '../lib/haptics';
import { ID_TYPE_META, IdType } from '../types/idDocument';

interface IdTypeOption {
  id: string;
  label: string;
  subtitle?: string;
  cardType: IdType;
  icon: typeof IdCardIcon;
  isOther?: boolean;
}

const ID_TYPE_OPTIONS: IdTypeOption[] = [
  {
    id: 'national-id',
    label: 'National ID',
    subtitle: 'NIN slip or card',
    cardType: 'national-id',
    icon: ShieldCheck,
  },
  {
    id: 'passport',
    label: 'International Passport',
    cardType: 'passport',
    icon: Globe,
  },
  {
    id: 'drivers-licence',
    label: 'Driver’s Licence',
    cardType: 'drivers-licence',
    icon: Car,
  },
  {
    id: 'voters-card',
    label: 'Voter’s Card',
    cardType: 'voters-card',
    icon: Vote,
  },
  {
    id: 'tax-id',
    label: 'Tax ID (TIN)',
    subtitle: 'Nigeria Revenue Service',
    cardType: 'others',
    icon: Landmark,
  },
  {
    id: 'residence-permit',
    label: 'Residence Permit',
    cardType: 'others',
    icon: Plane,
  },
  {
    id: 'student-id',
    label: 'Student ID',
    cardType: 'others',
    icon: GraduationCap,
  },
  {
    id: 'work-id',
    label: 'Work ID',
    cardType: 'others',
    icon: Briefcase,
  },
  {
    id: 'health-insurance',
    label: 'Health Insurance Card',
    cardType: 'others',
    icon: HeartPulse,
  },
  {
    id: 'other',
    label: 'Other',
    subtitle: 'Type your own ID name',
    cardType: 'others',
    icon: IdCardIcon,
    isOther: true,
  },
];

type PageStep = 'select-type' | 'scan';
type ScanSide = 'front' | 'back';
type CameraState = 'prompt' | 'starting' | 'active' | 'denied';

export function AddIdScanPage() {
  const navigate = useNavigate();
  const { setPendingDraft } = useAppStore();

  const [step, setStep] = useState<PageStep>('select-type');
  const [scrollTop, setScrollTop] = useState(0);

  const [selectedOption, setSelectedOption] = useState<IdTypeOption | null>(null);
  const [customName, setCustomName] = useState('');
  const [customNameError, setCustomNameError] = useState('');

  const [side, setSide] = useState<ScanSide>('front');
  const [cameraState, setCameraState] = useState<CameraState>('prompt');
  const [cameraError, setCameraError] = useState('');
  const [flashOn, setFlashOn] = useState(false);
  const [flashNotice, setFlashNotice] = useState('');

  const [frontImage, setFrontImage] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isPassport = selectedOption?.id === 'passport';
  const resolvedLabel = selectedOption?.isOther
    ? customName.trim()
    : selectedOption?.label ?? 'ID';

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setFlashOn(false);
  }, []);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  // Attach active stream whenever video element mounts
  useEffect(() => {
    if (cameraState === 'active' && !previewImage && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => undefined);
    }
  }, [cameraState, previewImage]);

  const startCamera = useCallback(async () => {
    setCameraError('');
    setFlashNotice('');

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('denied');
      setCameraError(
        'Camera isn’t available on this device. Upload a photo from your gallery instead.'
      );
      return;
    }

    setCameraState('starting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      setCameraState('active');
    } catch {
      setCameraState('denied');
      setCameraError(
        'Camera access was blocked. You can still upload a photo from your gallery.'
      );
    }
  }, []);

  const handleToggleFlash = async () => {
    triggerHaptic(6);
    setFlashNotice('');
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;

    const next = !flashOn;
    const capabilities = track.getCapabilities?.() as
      | (MediaTrackCapabilities & { torch?: boolean })
      | undefined;

    if (!capabilities?.torch) {
      setFlashNotice('Flash isn’t available on this camera.');
      return;
    }

    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setFlashOn(next);
    } catch {
      setFlashNotice('Couldn’t turn on flash on this device.');
    }
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;

    triggerHaptic(10);
    const canvas = document.createElement('canvas');
    const vw = video.videoWidth;
    const vh = video.videoHeight;

    // Crop to a centered 16:10 card frame matching the on-screen guide
    const targetRatio = 16 / 10;
    let cropW = vw * 0.88;
    let cropH = cropW / targetRatio;
    if (cropH > vh * 0.82) {
      cropH = vh * 0.82;
      cropW = cropH * targetRatio;
    }
    const sx = (vw - cropW) / 2;
    const sy = (vh - cropH) / 2;

    canvas.width = Math.round(cropW);
    canvas.height = Math.round(cropH);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setPreviewImage(dataUrl);
  };

  const handleGalleryPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setCameraError('Choose an image file from your gallery.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCameraError('');
        setPreviewImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const finishScan = (finalFront: string | null, finalBack: string | null) => {
    stopCamera();
    if (!selectedOption) return;

    setPendingDraft({
      type: selectedOption.cardType,
      label: resolvedLabel,
      frontImage: finalFront,
      backImage: finalBack,
    });
    navigate(ROUTES.editId('new'));
  };

  const handleUsePhoto = () => {
    triggerHaptic(8);
    if (!previewImage) return;

    if (side === 'front') {
      setFrontImage(previewImage);
      setPreviewImage(null);
      setSide('back');
      setFlashNotice('');
    } else {
      finishScan(frontImage, previewImage);
    }
  };

  const handleRetake = () => {
    triggerHaptic(6);
    setPreviewImage(null);
    setFlashNotice('');
  };

  const handleSkipAllPhotos = () => {
    triggerHaptic(6);
    finishScan(null, null);
  };

  const handleSkipBack = () => {
    triggerHaptic(6);
    finishScan(frontImage, null);
  };

  const handleSkipCurrentStep = () => {
    if (side === 'front') {
      handleSkipAllPhotos();
    } else {
      handleSkipBack();
    }
  };

  const handleSelectType = (option: IdTypeOption) => {
    triggerHaptic(6);
    setSelectedOption(option);
    setCustomNameError('');

    if (!option.isOther) {
      setSide('front');
      setFrontImage(null);
      setPreviewImage(null);
      setCameraState('prompt');
      setCameraError('');
      setStep('scan');
    }
  };

  const handleContinueOther = () => {
    if (!customName.trim()) {
      setCustomNameError('Enter a name for this ID.');
      return;
    }
    triggerHaptic(8);
    setCustomNameError('');
    setSide('front');
    setFrontImage(null);
    setPreviewImage(null);
    setCameraState('prompt');
    setCameraError('');
    setStep('scan');
  };

  const handleSkipOtherPhotos = () => {
    if (!customName.trim()) {
      setCustomNameError('Enter a name for this ID.');
      return;
    }
    triggerHaptic(6);
    setCustomNameError('');
    stopCamera();
    if (!selectedOption) return;
    setPendingDraft({
      type: selectedOption.cardType,
      label: customName.trim(),
      frontImage: null,
      backImage: null,
    });
    navigate(ROUTES.editId('new'));
  };

  const handleBackNavigation = () => {
    triggerHaptic(6);
    if (step === 'scan') {
      if (side === 'back' && !previewImage) {
        setSide('front');
        setPreviewImage(frontImage);
        return;
      }
      stopCamera();
      setPreviewImage(null);
      setStep('select-type');
      return;
    }
    navigate(ROUTES.home);
  };

  const sideLabel =
    side === 'front'
      ? isPassport
        ? 'Photo page (optional)'
        : 'Front (optional)'
      : 'Back (optional)';

  const progressText = side === 'front' ? '1 of 2' : '2 of 2';

  const inDarkViewfinder = step === 'scan' && cameraState === 'active' && !previewImage;

  return (
    <div
      style={{
        position: 'relative',
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        backgroundColor: inDarkViewfinder ? '#000000' : 'var(--color-bg)',
        color: inDarkViewfinder ? '#FFFFFF' : 'var(--color-text)',
        overflow: 'hidden',
      }}
    >
      {/* Hidden gallery file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleGalleryPick}
        style={{ display: 'none' }}
      />

      <AnimatePresence mode="wait" initial={false}>
        {step === 'select-type' ? (
          <motion.div
            key="step-select"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -18 }}
            transition={IOS_SPRING}
            className="screen-scroll"
            style={{
              paddingBottom:
                'calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
            }}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
          >
            <CollapsingHeader
              title="Add ID"
              subtitle="Choose the type of document you want to save. Photos are optional."
              scrollTop={scrollTop}
              leftAction={
                <button
                  type="button"
                  onClick={handleBackNavigation}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    color: 'var(--color-blue)',
                    fontSize: 'var(--text-body)',
                    marginLeft: -6,
                  }}
                >
                  <ChevronLeft size={22} strokeWidth={1.5} />
                  <span>Back</span>
                </button>
              }
            />

            <div
              className="screen-body"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-24)',
              }}
            >
              <GroupedList>
                {ID_TYPE_OPTIONS.map((option, index) => {
                  const Icon = option.icon;
                  const meta = ID_TYPE_META[option.cardType];
                  return (
                    <GroupedRow
                      key={option.id}
                      title={option.label}
                      subtitle={option.subtitle}
                      isLast={index === ID_TYPE_OPTIONS.length - 1}
                      showChevron
                      onClick={() => handleSelectType(option)}
                      leading={
                        <span
                          style={{
                            width: 32,
                            height: 32,
                            borderRadius: 8,
                            backgroundColor: meta.colorVar,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Icon size={17} strokeWidth={1.5} color="#FFFFFF" />
                        </span>
                      }
                    />
                  );
                })}
              </GroupedList>

              {selectedOption?.isOther && (
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={IOS_SPRING}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 'var(--space-16)',
                  }}
                >
                  <TextField
                    label="ID name"
                    maxLength={80}
                    placeholder="For example, Library Card"
                    value={customName}
                    error={customNameError}
                    autoFocus
                    onChange={(e) => {
                      setCustomName(e.target.value);
                      if (customNameError) setCustomNameError('');
                    }}
                  />
                  <Button onClick={handleContinueOther}>Continue to scan</Button>
                  <Button variant="secondary" onClick={handleSkipOtherPhotos}>
                    Skip photos & enter details
                  </Button>
                </motion.div>
              )}
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="step-scan"
            initial={{ opacity: 0, x: 18 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={IOS_SPRING}
            style={{
              display: 'flex',
              flexDirection: 'column',
              height: '100%',
              position: 'relative',
            }}
          >
            {/* Top bar */}
            <header
              style={{
                position: 'relative',
                zIndex: 20,
                height: 'calc(var(--nav-height) + env(safe-area-inset-top, 0px))',
                paddingTop: 'env(safe-area-inset-top, 0px)',
                paddingLeft: 'var(--page-margin)',
                paddingRight: 'var(--page-margin)',
                display: 'grid',
                gridTemplateColumns: '1fr auto 1fr',
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                onClick={handleBackNavigation}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 2,
                  color: inDarkViewfinder ? '#FFFFFF' : 'var(--color-blue)',
                  fontSize: 'var(--text-body)',
                  marginLeft: -6,
                  justifySelf: 'start',
                }}
              >
                <ChevronLeft size={22} strokeWidth={1.5} />
                <span>Back</span>
              </button>

              <span
                className="tabular-nums"
                style={{
                  fontSize: 'var(--text-caption)',
                  fontWeight: 'var(--weight-strong)',
                  color: inDarkViewfinder
                    ? 'rgba(255, 255, 255, 0.9)'
                    : 'var(--color-text-secondary)',
                }}
              >
                {progressText}
              </span>

              <div style={{ justifySelf: 'end', display: 'flex', gap: 'var(--space-8)' }}>
                {inDarkViewfinder ? (
                  <button
                    type="button"
                    aria-label={flashOn ? 'Turn off flash' : 'Turn on flash'}
                    onClick={handleToggleFlash}
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      backgroundColor: flashOn
                        ? 'var(--color-blue)'
                        : 'rgba(255, 255, 255, 0.16)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#FFFFFF',
                    }}
                  >
                    {flashOn ? (
                      <Zap size={18} strokeWidth={1.5} />
                    ) : (
                      <ZapOff size={18} strokeWidth={1.5} />
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSkipCurrentStep}
                    style={{
                      fontSize: 'var(--text-body)',
                      fontWeight: 'var(--weight-strong)',
                      color: 'var(--color-blue)',
                    }}
                  >
                    Skip
                  </button>
                )}
              </div>
            </header>

            {/* Thin 2-step progress bar */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 'var(--space-8)',
                padding: 'var(--space-8) var(--page-margin) 0',
                zIndex: 20,
              }}
            >
              <span
                style={{
                  height: 3,
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor: 'var(--color-blue)',
                }}
              />
              <span
                style={{
                  height: 3,
                  borderRadius: 'var(--radius-pill)',
                  backgroundColor:
                    side === 'back'
                      ? 'var(--color-blue)'
                      : inDarkViewfinder
                      ? 'rgba(255, 255, 255, 0.24)'
                      : 'var(--color-divider)',
                }}
              />
            </div>

            {/* Body based on camera state / preview */}
            {previewImage ? (
              /* Photo review state — scrollable on small screens */
              <div
                className="screen-scroll"
                style={{
                  flex: 1,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  padding:
                    'var(--space-16) var(--page-margin) calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
                  gap: 'var(--space-24)',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
                  <span
                    className="small-caps text-caption"
                    style={{ fontWeight: 'var(--weight-strong)', color: 'var(--color-blue)' }}
                  >
                    {sideLabel}
                  </span>
                  <h1 className="text-section">Check your photo</h1>
                  <p className="text-caption">
                    Make sure the name, number, and expiry date are easy to read.
                  </p>
                </div>

                <div
                  style={{
                    width: '100%',
                    aspectRatio: '16 / 10',
                    maxHeight: 220,
                    borderRadius: 'var(--radius-card)',
                    overflow: 'hidden',
                    backgroundColor: 'var(--color-bg-secondary)',
                    boxShadow: 'var(--shadow-card)',
                    border: '1px solid var(--color-divider)',
                    flexShrink: 0,
                  }}
                >
                  <img
                    src={previewImage}
                    alt={`${resolvedLabel} ${sideLabel}`}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)', flexShrink: 0 }}>
                  <Button onClick={handleUsePhoto}>Use Photo</Button>
                  <Button variant="secondary" onClick={handleRetake}>
                    Retake
                  </Button>
                  <Button variant="plain" onClick={handleSkipCurrentStep}>
                    {side === 'front'
                      ? 'Continue without photo'
                      : 'Skip back photo'}
                  </Button>
                </div>
              </div>
            ) : cameraState === 'active' ? (
              /* Live camera viewfinder */
              <div
                style={{
                  flex: 1,
                  position: 'relative',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  overflow: 'hidden',
                }}
              >
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                  }}
                />

                {/* Top side label */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 10,
                    padding: 'var(--space-24) var(--page-margin) 0',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 'var(--space-8)',
                    textAlign: 'center',
                  }}
                >
                  <span
                    className="small-caps"
                    style={{
                      fontSize: 'var(--text-caption)',
                      fontWeight: 'var(--weight-strong)',
                      color: '#FFFFFF',
                    }}
                  >
                    {resolvedLabel} · {sideLabel}
                  </span>
                  <p
                    style={{
                      fontSize: 'var(--text-caption)',
                      color: 'rgba(255, 255, 255, 0.84)',
                    }}
                  >
                    Fit the card inside the frame.
                  </p>
                </div>

                {/* Rounded 16:10 card guide frame */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 10,
                    padding: '0 var(--page-margin)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      aspectRatio: '16 / 10',
                      borderRadius: 'var(--radius-card)',
                      border: '2px solid rgba(255, 255, 255, 0.92)',
                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.52)',
                      pointerEvents: 'none',
                    }}
                  />
                </div>

                {/* Bottom camera controls */}
                <div
                  style={{
                    position: 'relative',
                    zIndex: 10,
                    padding:
                      'var(--space-24) var(--page-margin) calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 'var(--space-16)',
                  }}
                >
                  {flashNotice && (
                    <p
                      style={{
                        fontSize: 'var(--text-caption)',
                        color: 'rgba(255, 255, 255, 0.88)',
                        textAlign: 'center',
                      }}
                    >
                      {flashNotice}
                    </p>
                  )}

                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '1fr auto 1fr',
                      alignItems: 'center',
                      width: '100%',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        fileInputRef.current?.click();
                      }}
                      style={{
                        justifySelf: 'start',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 'var(--space-8)',
                        color: '#FFFFFF',
                        fontSize: 'var(--text-caption)',
                        fontWeight: 'var(--weight-strong)',
                        padding: '8px 0',
                      }}
                    >
                      <ImageIcon size={20} strokeWidth={1.5} />
                      <span>Gallery</span>
                    </button>

                    <motion.button
                      type="button"
                      aria-label={`Capture ${sideLabel}`}
                      whileTap={{ scale: 0.92 }}
                      transition={IOS_SPRING}
                      onClick={handleCapture}
                      style={{
                        width: 72,
                        height: 72,
                        borderRadius: '50%',
                        border: '4px solid #FFFFFF',
                        padding: 4,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <span
                        style={{
                          width: '100%',
                          height: '100%',
                          borderRadius: '50%',
                          backgroundColor: '#FFFFFF',
                          display: 'block',
                        }}
                      />
                    </motion.button>

                    <button
                      type="button"
                      onClick={handleSkipCurrentStep}
                      style={{
                        justifySelf: 'end',
                        color: '#FFFFFF',
                        fontSize: 'var(--text-body)',
                        fontWeight: 'var(--weight-strong)',
                        padding: '8px 0',
                      }}
                    >
                      Skip
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Polite optional photo screen — scrollable so buttons never clip */
              <div
                className="screen-scroll"
                style={{
                  flex: 1,
                  minHeight: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 'var(--space-24)',
                  padding:
                    'var(--space-24) var(--page-margin) calc(var(--space-32) + env(safe-area-inset-bottom, 0px))',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-8)' }}>
                  <span
                    className="small-caps text-caption"
                    style={{ fontWeight: 'var(--weight-strong)', color: 'var(--color-blue)' }}
                  >
                    {resolvedLabel} · {sideLabel}
                  </span>
                  <h1 className="text-title">
                    {side === 'front' ? 'Add photos (optional)' : 'Add back photo (optional)'}
                  </h1>
                  <p
                    className="text-body"
                    style={{
                      color: 'var(--color-text-secondary)',
                      marginTop: 4,
                    }}
                  >
                    {side === 'front'
                      ? 'Skip this step if you only want expiry reminders, or add a photo for quick access.'
                      : 'Adding the back side is optional. Scan it now, upload a photo, or skip to enter details.'}
                  </p>
                </div>

                {/* Actions right near the top so they are always visible without scrolling */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-16)', flexShrink: 0 }}>
                  {cameraError && (
                    <p
                      role="alert"
                      style={{
                        fontSize: 'var(--text-caption)',
                        color: 'var(--color-status-expired)',
                        textAlign: 'center',
                      }}
                    >
                      {cameraError}
                    </p>
                  )}

                  <Button onClick={handleSkipCurrentStep}>
                    {side === 'front'
                      ? 'Continue without photo'
                      : 'Skip back & enter details'}
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => {
                      triggerHaptic(8);
                      startCamera();
                    }}
                    disabled={cameraState === 'starting'}
                  >
                    <Camera size={18} strokeWidth={1.5} />
                    <span>
                      {cameraState === 'starting'
                        ? 'Opening camera…'
                        : 'Take photo with camera'}
                    </span>
                  </Button>

                  <Button
                    variant="secondary"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImageIcon size={18} strokeWidth={1.5} />
                    <span>Upload from gallery</span>
                  </Button>
                </div>

                {/* Subtle compact optional card outline */}
                <div
                  style={{
                    width: '100%',
                    maxWidth: 260,
                    margin: 'var(--space-8) auto 0',
                    aspectRatio: '16 / 10',
                    borderRadius: 'var(--radius-card)',
                    backgroundColor: 'var(--color-bg-secondary)',
                    border: '1.5px dashed var(--color-divider-strong)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 'var(--space-8)',
                    color: 'var(--color-text-secondary)',
                    flexShrink: 0,
                  }}
                >
                  <Camera size={24} strokeWidth={1.5} />
                  <span className="text-caption">{sideLabel}</span>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
