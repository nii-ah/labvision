import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { discussionService } from '../services/discussion.service';

interface Props {
  discussionId: number;
  imageId: number;
  className?: string;
}

export default function ForumImage({ discussionId, imageId, className = '' }: Props) {
  const [src, setSrc] = useState<string | null>(null);
  const [echec, setEchec] = useState(false);

  useEffect(() => {
    let url: string | null = null;
    let annule = false;
    setSrc(null);
    setEchec(false);

    discussionService
      .getImageBlob(discussionId, imageId)
      .then((blob) => {
        if (annule) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      })
      .catch(() => !annule && setEchec(true));

    return () => {
      annule = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [discussionId, imageId]);

  if (echec) {
    return (
      <div className={`flex items-center justify-center bg-bg-alt ${className}`}>
        <ImageOff className="w-6 h-6 text-[#7a969f]" />
      </div>
    );
  }
  if (!src) return <div className={`animate-pulse bg-bg-alt ${className}`} />;
  return <img src={src} alt="" className={`object-cover ${className}`} />;
}