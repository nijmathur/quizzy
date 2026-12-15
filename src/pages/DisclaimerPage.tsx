import LegalDocument from '../components/LegalDocument';
import disclaimerText from '../../DISCLAIMER.md?raw';

export default function DisclaimerPage() {
  return <LegalDocument text={disclaimerText} />;
}
