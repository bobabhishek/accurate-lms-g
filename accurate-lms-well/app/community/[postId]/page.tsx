import CommunityHub from '../../components/CommunityHub';

export default function CommunityPostPage({ params }: { params: { postId: string } }) {
  return <CommunityHub postId={params.postId} />;
}
