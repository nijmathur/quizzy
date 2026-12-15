import LegalDocument from '../components/LegalDocument';
import privacyText from '../../PRIVACY.md?raw';

export default function PrivacyPage() {
  return <LegalDocument text={privacyText} />;
}
