import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import toast from 'react-hot-toast';
import DashboardLayout from '../components/DashboardLayout';
import { useAuth } from '../contexts/AuthContext';
import { createPreviewUrl, prepareImage } from '../lib/image';
import { Camera, Save, ShieldCheck, UserRound, Lock, KeyRound, Mail } from 'lucide-react';

const TABS = [
  ['profile', 'School Profile', ShieldCheck],
  ['admin', 'Admin Profile', UserRound],
  ['password', 'Change Password', Lock],
  ['reset', 'Password Reset', KeyRound],
  ['security', 'Account Security', Mail],
];

const inputStyle = 'w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-4 py-3 text-[13px] text-[var(--text-primary)] outline-none transition focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent-border)]';
const TIMEZONES = ['UTC', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dubai', 'Asia/Riyadh', 'Europe/London', 'America/New_York'];

const Settings = () => {
  const { school, updateSchool } = useAuth();
  const [tab, setTab] = useState('profile');
  const [form, setForm] = useState({
    schoolName: school?.schoolName || '',
    adminName: school?.adminName || '',
    username: school?.username || '',
    email: school?.email || '',
    phone: school?.phone || '',
    address: school?.address || '',
    timezone: school?.timezone || 'Asia/Karachi',
    salaryDueDay: school?.salaryConfig?.dueDay || 1,
  });
  const [settings, setSettings] = useState(school || {});
  const [logo, setLogo] = useState(null);
  const [logoPreview, setLogoPreview] = useState(null);
  const [profilePicture, setProfilePicture] = useState(null);
  const [profilePreview, setProfilePreview] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [processingImage, setProcessingImage] = useState(false);
  const previewUrls = useRef([]);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingPassword, setSavingPassword] = useState(false);
  const [resetForm, setResetForm] = useState({ email: school?.email || '', otp: '', password: '', confirmPassword: '' });
  const [resetStage, setResetStage] = useState(1);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    axios.get('/api/settings')
      .then((res) => {
        setSettings(res.data);
        setForm({
          schoolName: res.data.schoolName || '',
          adminName: res.data.adminName || '',
          username: res.data.username || '',
          email: res.data.email || '',
          phone: res.data.phone || '',
          address: res.data.address || '',
          timezone: res.data.timezone || 'Asia/Karachi',
          salaryDueDay: res.data.salaryConfig?.dueDay || 1,
        });
      })
      .catch((error) => toast.error(error.response?.data?.message || 'Unable to load settings'));
  }, []);

  useEffect(() => () => previewUrls.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const trackPreview = (url) => {
    previewUrls.current = [...previewUrls.current, url];
    return url;
  };

  const handleImageChange = async (event, target) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setProcessingImage(true);
    try {
      const optimized = await prepareImage(file, target === 'logo'
        ? { maxDimension: 1024, maxBytes: 600 * 1024 }
        : { maxDimension: 640, maxBytes: 400 * 1024 });
      if (target === 'logo') {
        setLogo(optimized);
        setLogoPreview(trackPreview(createPreviewUrl(optimized)));
      } else {
        setProfilePicture(optimized);
        setProfilePreview(trackPreview(createPreviewUrl(optimized)));
      }
    } catch (error) {
      toast.error(error.message || 'Unable to prepare this image');
    } finally {
      setProcessingImage(false);
    }
  };

  const clearUploads = () => {
    setLogo(null);
    setLogoPreview(null);
    setProfilePicture(null);
    setProfilePreview(null);
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    setUploadProgress(0);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => {
        formData.append(key === 'salaryDueDay' ? 'salaryConfig[dueDay]' : key, value);
      });
      if (logo) formData.append('logo', logo);
      if (profilePicture) formData.append('profilePicture', profilePicture);
      const res = await axios.put('/api/settings', formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setUploadProgress(Math.min(100, Math.round((progressEvent.loaded * 100) / progressEvent.total)));
          }
        },
      });
      setSettings(res.data);
      updateSchool({ ...school, ...res.data });
      setUploadProgress(100);
      clearUploads();
      toast.success('Settings saved successfully');
    } catch (error) {
      setUploadProgress(0);
      toast.error(error.response?.data?.message || 'Unable to save settings');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (event) => {
    event.preventDefault();
    setSavingPassword(true);
    try {
      const res = await axios.post('/api/settings/change-password', passwordForm);
      toast.success(res.data.message || 'Password changed successfully');
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const sendOtp = async () => {
    setSendingOtp(true);
    try {
      const res = await axios.post('/api/auth/forgot-password', { email: resetForm.email });
      toast.success(res.data.message || 'OTP sent');
      setResetStage(2);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to send OTP');
    } finally {
      setSendingOtp(false);
    }
  };

  const verifyOtp = async () => {
    setSendingOtp(true);
    try {
      await axios.post('/api/auth/verify-otp', { email: resetForm.email, otp: resetForm.otp });
      toast.success('OTP verified');
      setResetStage(3);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to verify OTP');
    } finally {
      setSendingOtp(false);
    }
  };

  const resetPassword = async (event) => {
    event.preventDefault();
    setResetting(true);
    try {
      await axios.post('/api/auth/reset-password-otp', {
        email: resetForm.email,
        password: resetForm.password,
        confirmPassword: resetForm.confirmPassword,
      });
      toast.success('Password reset successfully');
      setResetForm({ email: settings.email || '', otp: '', password: '', confirmPassword: '' });
      setResetStage(1);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Unable to reset password');
    } finally {
      setResetting(false);
    }
  };

  const currentLogo = logoPreview || (settings.logo || school?.logo || null);
  const currentProfilePicture = profilePreview || (settings.profilePicture || school?.profilePicture || null);
  const timezoneOptions = Array.from(new Set([...TIMEZONES, form.timezone].filter(Boolean)));
  const field = (key, label, type = 'text') => (
    <label className="block">
      <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">{label}</span>
      <input type={type} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={inputStyle} />
    </label>
  );

  return (
    <DashboardLayout>
      <div className="mb-6">
        <h1 className="text-[26px] font-bold text-[var(--text-primary)]">Admin Settings</h1>
        <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Manage school identity, admin profile, passwords and account security.</p>
      </div>

      <div className="mb-5 flex gap-1.5 overflow-x-auto rounded-xl bg-[var(--bg-input)] p-1.5">
        {TABS.map(([key, label, Icon]) => (
          <button key={key} onClick={() => setTab(key)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-[12px] font-semibold transition ${tab === key ? 'bg-[var(--bg-card-solid)] text-[var(--accent)] shadow-sm' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      <div className="max-w-3xl rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-card)] p-6 shadow-[var(--glass-shadow)]">
        {(tab === 'profile' || tab === 'admin') && (
          <form onSubmit={saveProfile} className="space-y-5">
            {tab === 'profile' ? (
              <>
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)]">
                      {currentLogo ? <img src={currentLogo} alt="School logo" loading="lazy" className="h-full w-full object-cover" /> : <Camera size={30} className="text-white" />}
                    </div>
                    <label className="absolute -bottom-2 -right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] text-white">
                      <Camera size={14} />
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={(event) => handleImageChange(event, 'logo')} className="hidden" />
                    </label>
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">School Logo</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">PNG, JPG, WEBP, GIF or SVG · large photos are compressed automatically</p>
                  </div>
                </div>
                {field('schoolName', 'School Name *')}
                <label className="block">
                  <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">School Address</span>
                  <textarea rows="3" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className={`${inputStyle} resize-none`} />
                </label>
                {field('phone', 'School Contact Number')}
                <label className="block">
                  <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">Academic Timezone</span>
                  <select value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} className={inputStyle}>
                    {timezoneOptions.map((zone) => <option key={zone} value={zone}>{zone}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">Default Salary Due Day (1-28)</span>
                  <input type="number" min="1" max="28" value={form.salaryDueDay} onChange={(e) => setForm({ ...form, salaryDueDay: e.target.value })} className={inputStyle} />
                </label>
              </>
            ) : (
              <div className="space-y-5">
                <div className="flex items-center gap-6">
                  <div className="relative">
                    <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-[var(--accent)] to-[var(--accent-dark)]">
                      {currentProfilePicture ? <img src={currentProfilePicture} alt="Admin profile" loading="lazy" className="h-full w-full object-cover" /> : <UserRound size={30} className="text-white" />}
                    </div>
                    <label className="absolute -bottom-2 -right-2 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-[var(--accent)] text-white">
                      <Camera size={14} />
                      <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" onChange={(event) => handleImageChange(event, 'profilePicture')} className="hidden" />
                    </label>
                  </div>
                  <div>
                    <p className="font-semibold text-[var(--text-primary)]">Admin Profile Picture</p>
                    <p className="text-[12px] text-[var(--text-secondary)]">PNG, JPG, WEBP, GIF or SVG · large photos are compressed automatically</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  {field('adminName', 'Admin Full Name *')}
                  {field('username', 'Login Username *')}
                  {field('email', 'Admin Email *', 'email')}
                </div>
              </div>
            )}
            <button type="submit" disabled={savingProfile || processingImage} className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-3.5 text-[14px] font-bold text-white transition hover:opacity-90 disabled:opacity-60">
              <Save size={18} /> {processingImage ? 'Preparing image...' : savingProfile ? (uploadProgress ? `Uploading... ${uploadProgress}%` : 'Saving...') : 'Save Changes'}
            </button>
          </form>
        )}

        {tab === 'password' && (
          <form onSubmit={changePassword} className="space-y-5">
            <p className="text-[13px] text-[var(--text-secondary)]">Enter your current password and a new password of at least 8 characters.</p>
            {[
              ['currentPassword', 'Current Password *'],
              ['newPassword', 'New Password *'],
              ['confirmPassword', 'Confirm New Password *'],
            ].map(([key, label]) => (
              <label key={key} className="block">
                <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">{label}</span>
                <input type="password" required minLength={key === 'currentPassword' ? 1 : 8} value={passwordForm[key]} onChange={(e) => setPasswordForm({ ...passwordForm, [key]: e.target.value })} className={inputStyle} />
              </label>
            ))}
            <button type="submit" disabled={savingPassword} className="w-full rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-3.5 text-[14px] font-bold text-white transition hover:opacity-90 disabled:opacity-60">
              {savingPassword ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        )}

        {tab === 'reset' && (
          <form onSubmit={resetPassword} className="space-y-5">
            <div className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-4 py-3 text-[12px] text-[var(--text-secondary)]">
              {settings.emailConfigured ? 'Email delivery is configured. OTP will be sent to the admin email.' : 'Email delivery is not configured on this server. OTP recovery is available only when email delivery is enabled.'}
            </div>
            <label className="block">
              <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">Registered Email *</span>
              <input type="email" required value={resetForm.email} onChange={(e) => setResetForm({ ...resetForm, email: e.target.value })} className={inputStyle} />
            </label>
            {resetStage >= 2 && (
              <label className="block">
                <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">6-Digit OTP *</span>
                <input inputMode="numeric" maxLength={6} required value={resetForm.otp} onChange={(e) => setResetForm({ ...resetForm, otp: e.target.value.replace(/\D/g, '') })} className={inputStyle} />
              </label>
            )}
            {resetStage >= 3 && (
              <>
                <label className="block">
                  <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">New Password *</span>
                  <input type="password" required minLength={8} value={resetForm.password} onChange={(e) => setResetForm({ ...resetForm, password: e.target.value })} className={inputStyle} />
                </label>
                <label className="block">
                  <span className="mb-2 block text-[13px] font-medium text-[var(--text-primary)]">Confirm Password *</span>
                  <input type="password" required minLength={8} value={resetForm.confirmPassword} onChange={(e) => setResetForm({ ...resetForm, confirmPassword: e.target.value })} className={inputStyle} />
                </label>
              </>
            )}
            {resetStage === 1 && <button type="button" onClick={sendOtp} disabled={sendingOtp} className="w-full rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-3.5 text-[14px] font-bold text-white disabled:opacity-60">{sendingOtp ? 'Sending...' : 'Send OTP'}</button>}
            {resetStage === 2 && <button type="button" onClick={verifyOtp} disabled={sendingOtp} className="w-full rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-3.5 text-[14px] font-bold text-white disabled:opacity-60">{sendingOtp ? 'Verifying...' : 'Verify OTP'}</button>}
            {resetStage === 3 && <button type="submit" disabled={resetting} className="w-full rounded-xl bg-gradient-to-r from-[var(--accent)] to-[var(--accent-dark)] py-3.5 text-[14px] font-bold text-white disabled:opacity-60">{resetting ? 'Resetting...' : 'Reset Password'}</button>}
          </form>
        )}

        {tab === 'security' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[
              ['Role', settings.role || 'school_admin'],
              ['Username', settings.username || '—'],
              ['Registered Email', settings.email || '—'],
              ['Account Status', settings.status || 'active'],
              ['Last Login', settings.lastLoginDate ? new Date(settings.lastLoginDate).toLocaleString() : '—'],
              ['Password Changed', settings.passwordChangedAt ? new Date(settings.passwordChangedAt).toLocaleString() : 'Not updated yet'],
              ['OTP Recovery', settings.emailConfigured ? 'Available' : 'Email not configured'],
              ['Password Policy', 'Minimum 8 characters'],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-[var(--border-primary)] bg-[var(--bg-input)] px-4 py-3">
                <p className="text-[11px] text-[var(--text-secondary)]">{label}</p>
                <p className="mt-1 break-words font-semibold capitalize text-[var(--text-primary)]">{value}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Settings;
