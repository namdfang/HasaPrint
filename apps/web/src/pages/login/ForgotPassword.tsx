import { motion } from 'framer-motion';
import { Button } from '@/components/compat';
import { ArrowLeft } from '@/components/icons';
import React, { useEffect, useState } from 'react';
import OTPInput from 'react-otp-input';
import { Link } from 'react-router-dom';
import Logo from '../../assets/images/hasaprint-logo.svg';
import LogoDark from '../../assets/images/hasaprint-logo-dark.svg';

export default function ForgotPassword() {
  const [otp, setOtp] = useState('');
  const [timer, setTimer] = useState(30);

  useEffect(() => {
    let interval: any;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prevTimer) => prevTimer - 1);
      }, 1000);
    }

    return () => {
      clearInterval(interval);
    };
  }, [timer]);

  return (
    <div className="min-h-screen relative overflow-hidden flex items-center justify-center px-4 py-12">
      <div className="absolute inset-0 bg-gradient-mesh pointer-events-none" />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="relative z-10 w-full max-w-[440px]"
      >
        <div className="text-center mb-8">
          <img src={Logo} alt="HasaPrint" className="h-12 md:h-14 w-auto mx-auto select-none dark:hidden" />
          <img src={LogoDark} alt="HasaPrint" className="h-12 md:h-14 w-auto mx-auto select-none hidden dark:block" />
        </div>

        <div className="glass-strong glass-sheen relative rounded-3xl border border-surface-border shadow-modal p-8 md:p-10">
          <div className="mb-6">
            <h2 className="text-[28px] font-bold tracking-[-0.02em] text-ink-primary">Verify your account</h2>
            <p className="text-ink-secondary mt-1.5">Enter the 6-digit code sent to your email</p>
          </div>

          <div className="py-4 flex justify-center">
            <OTPInput
              value={otp}
              onChange={setOtp}
              inputType="number"
              numInputs={6}
              renderSeparator={<span className="w-3" />}
              inputStyle={{
                width: '48px',
                height: '48px',
                borderRadius: '12px',
                border: '2px solid #E2E1DE',
                fontSize: '20px',
                fontWeight: 600,
                color: '#44403C',
                background: 'rgba(255, 255, 255, 0.7)',
                outline: 'none',
                transition: 'border-color 0.15s ease',
              }}
              renderInput={(props) => (
                <input
                  {...props}
                  style={{
                    ...props.style,
                  }}
                  onFocus={(e) => {
                    e.target.style.borderColor = '#B8860B';
                    e.target.style.boxShadow = '0 0 0 3px rgba(184, 134, 11, 0.12)';
                    props.onFocus?.(e);
                  }}
                  onBlur={(e) => {
                    e.target.style.borderColor = '#E2E1DE';
                    e.target.style.boxShadow = 'none';
                    props.onBlur?.(e);
                  }}
                />
              )}
            />
          </div>

          <div className="text-center mt-4 mb-6">
            <p className="text-sm text-ink-secondary">
              {timer === 0 ? 'Didn\'t receive the code?' : `Resend code in ${timer}s`}
            </p>
            {timer === 0 && (
              <button
                className="text-primary-600 hover:text-primary-700 font-semibold text-sm mt-1 bg-transparent border-none cursor-pointer underline"
                onClick={() => setTimer(30)}
              >
                Resend code
              </button>
            )}
          </div>

          <Button
            type="primary"
            block
            size="large"
            className="!h-11 !font-bold"
            disabled={otp.length < 6}
          >
            Verify
          </Button>
        </div>

        <p className="mt-8 text-center">
          <Link to="/login" className="text-ink-tertiary hover:text-primary-600 font-semibold inline-flex items-center gap-1.5">
            <ArrowLeft size={16} />
            Back to sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
