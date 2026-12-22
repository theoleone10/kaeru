import { LegalPage } from '@/components/LegalPage';
import { supportPage } from '@/legal/text';

/** The support page: the Support URL on the App Store listing, and the website's footer link. */
export default function SupportScreen() {
  return <LegalPage doc={supportPage} />;
}
